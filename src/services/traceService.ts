import {
  Batch,
  StorageUnit,
  FeedbackRecord,
  EvidenceRecord,
  SupplyChainEvent,
  StorageCondition,
  StakeholderRole,
  VerificationState,
  PowerSourceStatus,
  SolarGenerationStatus,
  LineageNode,
  LineageLink,
} from '../types';
import { supabase } from './supabaseClient';
import { BackendError, audit, must, sha256, toBackendError, uniqueCode, updateBatch } from './backend';
import { ALL_DEMO_BATCHES, MOCK_STORAGE_UNITS, DEMO_LINEAGE_NODES, DEMO_LINEAGE_LINKS } from '../data/mockData';
import { calculateBatchScore } from './scoreService';
import { locate } from '../lib/places';
import { setBackendState } from '../lib/backendState';


export interface CreateBatchInput {
  productName: string;
  category: string;
  variety?: string;
  quantity: number;
  unit: 'KG' | 'QUINTAL' | 'TONNES' | 'PACKS' | 'CRATES';
  origin: string;
  coordinates?: { lat: number; lng: number };
  originFarmerId?: string;
  originFarmerName: string;
  harvestDate?: string;
  expiryDays: number;
  notes?: string;
  evidence?: {
    previewUrl: string;
    captureType: 'PHOTO' | 'VIDEO';
  };
  labCertificate?: {
    certificateId: string;
    title: string;
    issuer: string;
    documentRef: string;
    pesticidePpm?: string;
    fileUrl?: string;
  };
}

export interface TransformBatchInput {
  parentBatchIds: string[];
  productName: string;
  category: string;
  variety?: string;
  quantity: number;
  unit: 'KG' | 'QUINTAL' | 'TONNES' | 'PACKS' | 'CRATES';
  processorName: string;
  organizationId?: string;
  organizationName: string;
  location: string;
  notes: string;
  expiryDays: number;
  evidence?: {
    previewUrl: string;
    captureType: 'PHOTO' | 'VIDEO';
  };
}

export interface ITraceService {
  getBatchById(batchId: string): Promise<Batch | null>;
  searchBatches(query: string): Promise<Batch[]>;
  getAllBatches(): Promise<Batch[]>;
  getBatchesForUser(userRole: StakeholderRole, userName: string, orgName: string): Promise<Batch[]>;
  getIncomingBatches(userRole: StakeholderRole, orgName: string): Promise<Batch[]>;
  getStorageUnits(): Promise<StorageUnit[]>;
  getStorageUnit(unitId: string): Promise<StorageUnit | null>;
  createBatch(input: CreateBatchInput): Promise<Batch>;
  transformBatch(input: TransformBatchInput): Promise<Batch>;
  receiveBatch(
    batchId: string,
    actorName: string,
    actorRole: StakeholderRole,
    orgName: string,
    location: string,
    notes?: string,
    evidence?: { previewUrl: string; captureType: 'PHOTO' | 'VIDEO' }
  ): Promise<Batch>;
  transferBatch(
    batchId: string,
    fromActor: string,
    fromRole: StakeholderRole,
    toRole: StakeholderRole,
    toOrgName: string,
    destinationLocation: string,
    transitNotes: string,
    evidence?: { previewUrl: string; captureType: 'PHOTO' | 'VIDEO' }
  ): Promise<Batch>;
  assignStorageUnit(
    batchId: string,
    storageUnitId: string,
    operatorName: string,
    orgName: string,
    notes?: string
  ): Promise<Batch>;
  recordStorageCondition(
    batchId: string,
    condition: {
      temperature: number;
      humidity: number;
      powerStatus: PowerSourceStatus;
      solarStatus: SolarGenerationStatus;
      conditionStatus: 'SAFE' | 'WARNING' | 'OUT_OF_RANGE';
      notes?: string;
    }
  ): Promise<Batch>;
  addEvidenceToBatch(
    batchId: string,
    evidence: {
      previewUrl: string;
      captureType: 'PHOTO' | 'VIDEO';
      capturedBy: string;
      captureLocation: string;
      notes?: string;
    }
  ): Promise<EvidenceRecord>;
  submitFeedback(
    batchId: string,
    feedback: {
      fromRole: StakeholderRole;
      toRole: StakeholderRole;
      category: 'QUALITY' | 'ACCURACY' | 'PACKAGING' | 'HANDLING' | 'TIMELINESS' | 'CONDITION' | 'TRACEABILITY' | 'OVERALL';
      score: number;
      comment: string;
      submittedBy: string;
    }
  ): Promise<FeedbackRecord>;
  submitConsumerFeedback(
    batchId: string,
    feedback: {
      category: 'QUALITY' | 'ACCURACY' | 'PACKAGING' | 'HANDLING' | 'TRACEABILITY' | 'OVERALL';
      score: number;
      comment: string;
      submittedBy?: string;
    }
  ): Promise<FeedbackRecord>;
  verifyBatchAsAuthority(
    batchId: string,
    inspectorName: string,
    decision: VerificationState,
    auditNotes: string,
    contaminationSeverity?: 'LOW' | 'MEDIUM' | 'CRITICAL'
  ): Promise<Batch>;
  getBatchLineageGraph(batchId: string): Promise<{ nodes: LineageNode[]; links: LineageLink[] }>;
  getBatchTimeline(batchId: string): Promise<SupplyChainEvent[]>;
  getBatchRouteLocations(batchId: string): Promise<Array<{ stage: string; location: string; coordinates: { lat: number; lng: number }; actor: string; timestamp: string }>>;
  resetToDemoData(): Promise<void>;
  subscribe(cb: () => void): () => void;
}

const PENDING_BATCHES_KEY = 'ft_local_custom_batches_v1';

class SupabaseTraceService implements ITraceService {
  private subscribers: Array<() => void> = [];

  constructor() {
    // Swap saved copies for live records as soon as the signal is back.
    window.addEventListener('online', () => this.notify());

    // Set up Realtime subscription on batches table
    try {
      supabase
        .channel('public:batches')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'batches' },
          () => {
            this.notify();
          }
        )
        .subscribe();
    } catch (e) {
      console.warn('Supabase realtime subscription failed:', e);
    }
  }

  public subscribe(cb: () => void) {
    this.subscribers.push(cb);
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== cb);
    };
  }

  private notify() {
    this.subscribers.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.error('Subscriber notify error:', err);
      }
    });
  }

  /** Loads everything attached to a set of batches in five queries, however many batches there are. */
  private async mapRows(rows: any[]): Promise<Batch[]> {
    if (rows.length === 0) return [];
    const codes = rows.map((r) => r.batch_code);
    const [events, parents, children, feedbacks, certificates] = await Promise.all([
      supabase.from('supply_chain_events').select('*').in('batch_code', codes).order('timestamp', { ascending: true }),
      supabase.from('batch_lineage').select('parent_batch_code, child_batch_code').in('child_batch_code', codes),
      supabase.from('batch_lineage').select('parent_batch_code, child_batch_code').in('parent_batch_code', codes),
      supabase.from('feedbacks').select('*').in('batch_code', codes).order('created_at', { ascending: false }),
      supabase.from('certificates').select('*').in('batch_code', codes),
    ]);
    const failed = [events, parents, children, feedbacks, certificates].find((r) => r.error);
    if (failed?.error) throw toBackendError('load batch records', failed.error);

    return rows.map((row) => {
      const code = row.batch_code;
      const own = (list: any[] | null) => (list || []).filter((item) => item.batch_code === code);
      return this.toBatch(
        row,
        own(events.data).map((e) => this.toEvent(e, row)),
        (parents.data || []).filter((l: any) => l.child_batch_code === code).map((l: any) => l.parent_batch_code),
        (children.data || []).filter((l: any) => l.parent_batch_code === code).map((l: any) => l.child_batch_code),
        own(feedbacks.data),
        own(certificates.data)
      );
    });
  }

  private toEvent(e: any, row?: any): SupplyChainEvent {
    return {
      eventId: e.event_code || e.id,
      batchId: e.batch_code,
      eventType: e.event_type,
      actor: e.actor,
      actorRole: e.actor_role as StakeholderRole,
      organization: e.organization,
      location: e.location,
      // Left empty when unrecorded: the route map then places the stop by its location name.
      coordinates: e.lat != null && e.lng != null ? { lat: Number(e.lat), lng: Number(e.lng) } : undefined,
      timestamp: e.timestamp,
      quantity: e.quantity || (row ? `${row.quantity} ${row.unit}` : ''),
      notes: e.notes || '',
      previousLocation: e.previous_location,
      newLocation: e.new_location,
      verificationState: (e.verification_state || 'PENDING') as VerificationState,
      evidenceIds: e.evidence_ids || [],
      storageCondition: e.storage_condition || undefined,
    };
  }

  private toBatch(
    row: any,
    events: SupplyChainEvent[],
    parentBatchIds: string[],
    childBatchIds: string[],
    feedbackRows: any[],
    certificateRows: any[]
  ): Batch {
    const feedbacks: FeedbackRecord[] = feedbackRows.length
      ? feedbackRows.map((f) => ({
          feedbackId: f.feedback_code || f.id,
          batchId: f.batch_code,
          eventId: f.event_code || '',
          fromRole: f.from_role,
          toRole: f.to_role,
          submittedBy: f.submitted_by,
          category: f.category,
          score: f.score,
          comment: f.comment,
          createdAt: f.created_at,
          status: f.status || 'PUBLISHED',
        }))
      : row.feedbacks || [];

    const certificates: any[] = certificateRows.length
      ? certificateRows.map((c) => ({
          certificateId: c.certificate_code || c.id,
          title: c.title,
          issuer: c.issuer,
          type: c.type,
          issuedDate: c.issued_date,
          expiryDate: c.expiry_date,
          verificationStatus: c.verification_status,
          documentRef: c.document_ref,
          isDemoNonFSSAI: !!c.is_demo_non_fssai,
        }))
      : row.certificates || [];

    // Seeded rows keep their last reading on the event, not on the batch.
    const currentStorage =
      row.current_storage || [...events].reverse().find((e) => e.storageCondition?.temperature != null)?.storageCondition || undefined;

    let scoreBreakdown = row.score_breakdown;
    if (!scoreBreakdown?.totalScore) {
      scoreBreakdown = calculateBatchScore({
        origin: row.origin,
        originFarmerName: row.origin_farmer_name,
        category: row.category,
        variety: row.variety,
        productionDate: row.production_date,
        expiryDate: row.expiry_date,
        parentBatchIds,
        events,
        evidences: row.evidences || [],
        feedbacks,
        certificates,
        currentStorage,
        contaminationFlag: row.contamination_flag,
      });
    }

    return {
      batchId: row.batch_code,
      productName: row.product_name,
      category: row.category,
      variety: row.variety || undefined,
      quantity: Number(row.quantity),
      unit: row.unit,
      origin: row.origin,
      originFarmerId: row.origin_farmer_id || 'FAR-ORIGIN',
      originFarmerName: row.origin_farmer_name,
      currentOwner: row.current_owner,
      currentOwnerRole: row.current_owner_role as StakeholderRole,
      currentLocation: row.current_location,
      status: row.status,
      createdAt: row.created_at,
      harvestDate: row.harvest_date || undefined,
      productionDate: row.production_date || undefined,
      expiryDate: row.expiry_date,
      parentBatchIds,
      childBatchIds,
      scoreBreakdown,
      currentStorage,
      events,
      evidences: row.evidences || [],
      feedbacks,
      certificates,
      qrCodeString: row.qr_code_string || `FARM-TRACER://BATCH/${row.batch_code}`,
      contaminationFlag: row.contamination_flag || undefined,
    };
  }

  // Batches registered on this device that the database doesn't have yet.
  private getLocalBatches(): Record<string, Batch> {
    try {
      return JSON.parse(localStorage.getItem(PENDING_BATCHES_KEY) || '{}');
    } catch {
      return {};
    }
  }

  private setLocalBatches(all: Record<string, Batch>) {
    try {
      localStorage.setItem(PENDING_BATCHES_KEY, JSON.stringify(all));
    } catch {
      throw new BackendError("Couldn't keep this batch on the device: its storage is full.");
    }
  }

  public getPendingBatches(): Batch[] {
    return Object.values(this.getLocalBatches());
  }

  /** Sends batches registered while offline, including ones earlier versions failed to store. */
  public async syncPendingBatches(): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;
    for (const batch of this.getPendingBatches()) {
      try {
        const existing = await must(
          'check the batch',
          supabase.from('batches').select('id').eq('batch_code', batch.batchId).maybeSingle()
        );
        if (!existing) await this.insertHarvest(batch);
        const all = this.getLocalBatches();
        delete all[batch.batchId];
        this.setLocalBatches(all);
        success++;
      } catch (error) {
        console.warn(`Batch ${batch.batchId} is still waiting to sync:`, error);
        failed++;
      }
    }
    if (success) this.notify();
    return { success, failed };
  }

  private inFlight = new Map<string, Promise<Batch[]>>();

  /** Runs a batch query; falls back to the last good answer, then the bundled samples, only when it can't be reached. */
  private readBatches(cacheKey: string, query: PromiseLike<{ data: any[] | null; error: any }>, fallback: () => Batch[]) {
    // Dashboards ask for the same list twice at once.
    let read = this.inFlight.get(cacheKey);
    if (!read) {
      read = this.runRead(cacheKey, query, fallback).finally(() => this.inFlight.delete(cacheKey));
      this.inFlight.set(cacheKey, read);
    }
    return read;
  }

  private async runRead(cacheKey: string, query: PromiseLike<{ data: any[] | null; error: any }>, fallback: () => Batch[]) {
    try {
      const { data, error } = await query;
      if (error) throw toBackendError('load batches', error);
      const batches = await this.mapRows(data || []);
      setBackendState('live');
      try {
        localStorage.setItem(cacheKey, JSON.stringify(batches));
      } catch {
        // Too large to keep offline; the live answer is still good.
      }
      return batches;
    } catch (error) {
      console.warn('Reading from the database failed, using saved records:', error);
      setBackendState('unreachable');
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) return JSON.parse(cached) as Batch[];
      } catch {
        // Unreadable cache: use the samples.
      }
      return fallback();
    }
  }

  private withPending(batches: Batch[], include: (b: Batch) => boolean = () => true) {
    const known = new Set(batches.map((b) => b.batchId));
    return [...this.getPendingBatches().filter((b) => !known.has(b.batchId) && include(b)), ...batches];
  }

  /** A batch never opened on this device may still be in the saved list, which beats the bundled sample. */
  private savedCopy(batchId: string): Batch[] {
    try {
      const saved: Batch[] = JSON.parse(localStorage.getItem('ft_live_batches') || '[]');
      const match = saved.find((b) => b.batchId === batchId);
      if (match) return [match];
    } catch {
      // Unreadable list: use the sample.
    }
    return ALL_DEMO_BATCHES[batchId] ? [ALL_DEMO_BATCHES[batchId]] : [];
  }

  public async getBatchById(batchId: string): Promise<Batch | null> {
    const [batch] = await this.readBatches(
      `ft_live_batch_${batchId}`,
      supabase.from('batches').select('*').eq('batch_code', batchId).limit(1),
      () => this.savedCopy(batchId)
    );
    return batch || this.getLocalBatches()[batchId] || null;
  }

  public async searchBatches(query: string): Promise<Batch[]> {
    const q = query.toLowerCase().trim();
    const all = await this.getAllBatches();
    if (!q) return all;
    return all.filter((b) => [b.batchId, b.productName, b.origin, b.currentOwner].some((field) => field?.toLowerCase().includes(q)));
  }

  public async getAllBatches(): Promise<Batch[]> {
    const batches = await this.readBatches(
      'ft_live_batches',
      supabase.from('batches').select('*').order('created_at', { ascending: false }),
      () => Object.values(ALL_DEMO_BATCHES)
    );
    return this.withPending(batches);
  }

  public async getBatchesForUser(userRole: StakeholderRole, userName: string, orgName: string): Promise<Batch[]> {
    const all = await this.getAllBatches();
    if (userRole === 'ADMIN' || userRole === 'AUTHORITY') return all;
    const has = (field: string | undefined, value: string) => !!value && !!field?.toLowerCase().includes(value.toLowerCase());
    if (userRole === 'FARMER') return all.filter((b) => has(b.originFarmerName, userName) || b.currentOwnerRole === 'FARMER');
    const roles: StakeholderRole[] =
      userRole === 'PROCESSOR' || userRole === 'FACTORY' || userRole === 'MANUFACTURER'
        ? ['PROCESSOR', 'FACTORY', 'MANUFACTURER']
        : userRole === 'TRANSPORTER' || userRole === 'DISTRIBUTOR'
          ? ['TRANSPORTER', 'DISTRIBUTOR']
          : [userRole];
    return all.filter((b) => has(b.currentOwner, orgName) || roles.includes(b.currentOwnerRole));
  }

  public async getIncomingBatches(
    userRole: StakeholderRole,
    orgName: string
  ): Promise<Batch[]> {
    try {
      const all = await this.getAllBatches();
      if (userRole === 'MANDI') {
        return all.filter((b) => b.currentOwnerRole === 'FARMER' && b.status === 'ACTIVE');
      }
      if (userRole === 'WAREHOUSE') {
        return all.filter((b) => (b.currentOwnerRole === 'MANDI' || b.currentOwnerRole === 'FARMER') && b.status === 'ACTIVE');
      }
      if (userRole === 'PROCESSOR' || userRole === 'FACTORY') {
        return all.filter((b) => (b.currentOwnerRole === 'WAREHOUSE' || b.currentOwnerRole === 'MANDI') && b.status === 'STORED');
      }
      if (userRole === 'RETAILER') {
        return all.filter((b) => b.currentOwnerRole === 'TRANSPORTER' || b.currentOwnerRole === 'PROCESSOR');
      }
      return [];
    } catch (err) {
      return [];
    }
  }

  public async getStorageUnits(): Promise<StorageUnit[]> {
    try {
      const { data, error } = await supabase
        .from('storage_units')
        .select('*')
        .order('name');

      if (error || !data || data.length === 0) {
        return MOCK_STORAGE_UNITS;
      }

      return data.map((u: any) => ({
        storageUnitId: u.code,
        name: u.name,
        type: u.type,
        location: u.location,
        capacity: u.capacity,
        currentStatus: u.current_status,
        powerStatus: u.power_status as PowerSourceStatus,
        solarStatus: u.solar_status as SolarGenerationStatus,
        solarOutputWatts: Number(u.solar_output_watts || 0),
        batteryPercentage: Number(u.battery_percentage || 100),
        safeTemperatureMin: Number(u.safe_temperature_min),
        safeTemperatureMax: Number(u.safe_temperature_max),
        safeHumidityMin: Number(u.safe_humidity_min || 40),
        safeHumidityMax: Number(u.safe_humidity_max || 70),
        demoState: (u.demo_state || 'DEMO_SIMULATED') as any,
      }));
    } catch (err) {
      return MOCK_STORAGE_UNITS;
    }
  }

  public async getStorageUnit(unitId: string): Promise<StorageUnit | null> {
    const units = await this.getStorageUnits();
    return units.find((u) => u.storageUnitId === unitId) || null;
  }

  public async createBatch(input: CreateBatchInput): Promise<Batch> {
    const timestamp = new Date().toISOString();
    const batchCode = `FT-${new Date().getFullYear()}-FRM-${Math.floor(100000 + Math.random() * 900000)}`;
    const eventCode = uniqueCode('EVT-HARV');
    const evidenceCode = input.evidence ? uniqueCode('EVD-HARV') : '';

    const expiryDate = new Date(Date.now() + (input.expiryDays || 365) * 24 * 60 * 60 * 1000).toISOString();

    const newEvidence: EvidenceRecord[] = input.evidence
      ? [
          {
            evidenceId: evidenceCode,
            eventId: eventCode,
            batchId: batchCode,
            captureType: input.evidence.captureType,
            capturedAt: timestamp,
            capturedBy: input.originFarmerName,
            captureLocation: input.origin,
            previewUrl: input.evidence.previewUrl,
            uploadState: 'LOCAL_CAPTURED',
            verificationState: 'VERIFIED',
            metadata: {
              deviceCameraOnly: true,
              geoAccuracyMeters: 3.5,
              tamperProofHash: await sha256(input.evidence.previewUrl),
            },
          },
        ]
      : [];

    const initialEvent: SupplyChainEvent = {
      eventId: eventCode,
      batchId: batchCode,
      eventType: 'HARVESTED',
      actor: input.originFarmerName,
      actorRole: 'FARMER',
      organization: `${input.originFarmerName} Farm Collective`,
      location: input.origin,
      coordinates: input.coordinates,
      timestamp,
      quantity: `${input.quantity} ${input.unit}`,
      notes: input.notes || 'Batch created at farm origin with verified harvest metadata.',
      verificationState: 'VERIFIED',
      evidenceIds: evidenceCode ? [evidenceCode] : [],
    };

    const certificates: any[] = [
      {
        certificateId: uniqueCode('CERT-ORIGIN'),
        title: 'Farm Origin Registration Standard',
        issuer: 'Maharashtra Organic Farming Federation (Demo)',
        type: 'ORIGIN_VERIFICATION',
        issuedDate: timestamp.split('T')[0],
        expiryDate: expiryDate.split('T')[0],
        verificationStatus: 'VERIFIED',
        documentRef: `DOC-ORIGIN-${batchCode}`,
        isDemoNonFSSAI: true,
      },
    ];

    if (input.labCertificate) {
      certificates.unshift({
        certificateId: input.labCertificate.certificateId || uniqueCode('CERT-LAB'),
        title: input.labCertificate.title || 'NABL Accredited Soil & Pesticide Residue Test Certificate',
        issuer: input.labCertificate.issuer || 'AgriTest Laboratories NABL #4912',
        type: 'LAB_TEST',
        issuedDate: timestamp.split('T')[0],
        expiryDate: expiryDate.split('T')[0],
        verificationStatus: 'VERIFIED',
        documentRef: input.labCertificate.documentRef || `NABL-TEST-${batchCode}`,
        isDemoNonFSSAI: false,
      });
    }

    const scoreBreakdown = calculateBatchScore({
      origin: input.origin,
      originFarmerName: input.originFarmerName,
      category: input.category,
      variety: input.variety,
      productionDate: timestamp,
      expiryDate,
      parentBatchIds: [],
      events: [initialEvent],
      evidences: newEvidence,
      feedbacks: [],
      certificates,
    });

    const createdBatch: Batch = {
      batchId: batchCode,
      productName: input.productName,
      category: input.category,
      variety: input.variety || 'Standard Grade',
      quantity: input.quantity,
      unit: input.unit,
      origin: input.origin,
      originFarmerId: input.originFarmerId || 'usr-farmer-local',
      originFarmerName: input.originFarmerName,
      currentOwner: `${input.originFarmerName} Farm Collective`,
      currentOwnerRole: 'FARMER',
      currentLocation: input.origin,
      status: 'ACTIVE',
      createdAt: timestamp,
      harvestDate: input.harvestDate || timestamp,
      productionDate: timestamp,
      expiryDate,
      parentBatchIds: [],
      childBatchIds: [],
      events: [initialEvent],
      evidences: newEvidence,
      feedbacks: [],
      certificates,
      scoreBreakdown,
      qrCodeString: `https://farmtracer.app/trace/${batchCode}`,
    };

    try {
      await this.insertHarvest(createdBatch);
    } catch (error) {
      // No signal in the field: keep the batch on the device and send it later.
      if (!(error instanceof BackendError && error.offline)) throw error;
      this.setLocalBatches({ ...this.getLocalBatches(), [batchCode]: createdBatch });
    }

    this.notify();
    return createdBatch;
  }

  /**
   * `batches.origin_farmer_id` references `profiles.id`, which is not the auth user id.
   * Sending the auth id breaks the foreign key and the whole insert is refused.
   */
  private async signedInProfileId(): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return null;
    const { data: profile } = await supabase.from('profiles').select('id').eq('user_id', userId).maybeSingle();
    return profile?.id ?? null;
  }

  private async insertHarvest(batch: Batch): Promise<void> {
    const event = batch.events[0];
    const at = event?.coordinates;
    const row = await must(
      'register the batch',
      supabase
        .from('batches')
        .insert({
          batch_code: batch.batchId,
          product_name: batch.productName,
          category: batch.category,
          variety: batch.variety,
          quantity: batch.quantity,
          unit: batch.unit,
          origin: batch.origin,
          origin_farmer_id: await this.signedInProfileId(),
          origin_farmer_name: batch.originFarmerName,
          current_owner: batch.currentOwner,
          current_owner_role: batch.currentOwnerRole,
          current_location: batch.currentLocation,
          lat: at?.lat ?? null,
          lng: at?.lng ?? null,
          status: batch.status,
          harvest_date: batch.harvestDate,
          production_date: batch.productionDate,
          expiry_date: batch.expiryDate,
          total_score: batch.scoreBreakdown.totalScore,
          score_breakdown: batch.scoreBreakdown,
          evidences: batch.evidences,
          feedbacks: [],
          certificates: batch.certificates,
          qr_code_string: batch.qrCodeString,
        })
        .select('id')
        .single()
    );
    if (!event) return;

    // Earlier versions stored the event even though the batch was refused.
    const { data: stored } = await supabase.from('supply_chain_events').select('id').eq('batch_code', batch.batchId).limit(1);
    if (!stored?.length) await this.insertEvent(event, row.id);
    await audit({
      action: 'BATCH_CREATED',
      actor_name: batch.originFarmerName,
      actor_role: 'FARMER',
      entity_type: 'BATCH',
      entity_id: batch.batchId,
      details: { quantity: batch.quantity, unit: batch.unit, origin: batch.origin },
    });
  }

  private async insertEvent(event: SupplyChainEvent, batchRowId?: string) {
    await must(
      'record the event',
      supabase.from('supply_chain_events').insert({
        event_code: event.eventId,
        batch_id: batchRowId,
        batch_code: event.batchId,
        event_type: event.eventType,
        actor: event.actor,
        actor_role: event.actorRole,
        organization: event.organization,
        location: event.location,
        lat: event.coordinates?.lat ?? null,
        lng: event.coordinates?.lng ?? null,
        timestamp: event.timestamp,
        quantity: event.quantity || null,
        notes: event.notes,
        verification_state: event.verificationState,
        evidence_ids: event.evidenceIds || [],
        storage_condition: event.storageCondition ?? null,
      })
    );
  }

  public async transformBatch(input: TransformBatchInput): Promise<Batch> {
    const timestamp = new Date().toISOString();
    const batchCode = `FT-${new Date().getFullYear()}-PROC-${Math.floor(100000 + Math.random() * 900000)}`;
    const eventCode = uniqueCode('EVT-TRNF');
    const evidenceCode = input.evidence ? uniqueCode('EVD-TRNF') : '';
    const expiryDate = new Date(Date.now() + (input.expiryDays || 180) * 24 * 60 * 60 * 1000).toISOString();

    // Fetch parent batches to carry over origin
    let origin = 'Regional Certified Hub';
    let originFarmerName = 'Multiple Sourced Farmers';
    if (input.parentBatchIds.length > 0) {
      const parent = await this.getBatchById(input.parentBatchIds[0]);
      if (parent) {
        origin = parent.origin;
        originFarmerName = parent.originFarmerName;
      }
    }

    const newEvidence: EvidenceRecord[] = input.evidence
      ? [
          {
            evidenceId: evidenceCode,
            eventId: eventCode,
            batchId: batchCode,
            captureType: input.evidence.captureType,
            capturedAt: timestamp,
            capturedBy: input.processorName,
            captureLocation: input.location,
            previewUrl: input.evidence.previewUrl,
            uploadState: 'LOCAL_CAPTURED',
            verificationState: 'VERIFIED',
            metadata: {
              deviceCameraOnly: true,
              geoAccuracyMeters: 2.8,
              tamperProofHash: await sha256(input.evidence.previewUrl),
            },
          },
        ]
      : [];

    const at = await locate(input.location);
    const transformEvent: SupplyChainEvent = {
      eventId: eventCode,
      batchId: batchCode,
      eventType: 'TRANSFORMED',
      actor: input.processorName,
      actorRole: 'PROCESSOR',
      organization: input.organizationName,
      location: input.location,
      coordinates: at.lat != null && at.lng != null ? { lat: at.lat, lng: at.lng } : undefined,
      timestamp,
      quantity: `${input.quantity} ${input.unit}`,
      notes: `Milled & Transformed from parent batches: ${input.parentBatchIds.join(', ')}. ${input.notes}`,
      verificationState: 'VERIFIED',
      evidenceIds: evidenceCode ? [evidenceCode] : [],
    };

    const scoreBreakdown = calculateBatchScore({
      origin,
      originFarmerName,
      category: input.category,
      variety: input.variety,
      productionDate: timestamp,
      expiryDate,
      parentBatchIds: input.parentBatchIds,
      events: [transformEvent],
      evidences: newEvidence,
      feedbacks: [],
      certificates: [],
    });

    const insertedBatch = await must(
      'create the batch',
      supabase
      .from('batches')
      .insert({
        batch_code: batchCode,
        product_name: input.productName,
        category: input.category,
        variety: input.variety || 'Milled Formulation',
        quantity: input.quantity,
        unit: input.unit,
        origin,
        origin_farmer_name: originFarmerName,
        current_owner: input.organizationName,
        current_owner_role: 'PROCESSOR',
        current_location: input.location,
        lat: at.lat,
        lng: at.lng,
        status: 'ACTIVE',
        production_date: timestamp,
        expiry_date: expiryDate,
        total_score: scoreBreakdown.totalScore,
        score_breakdown: scoreBreakdown,
        evidences: newEvidence,
        feedbacks: [],
        certificates: [
          {
            certificateId: uniqueCode('CERT-ISO'),
            title: 'Clean Processing & Formulation Audit',
            issuer: 'Food Integrity Standards Board (Demo)',
            type: 'PACKAGING_STANDARD',
            issuedDate: timestamp.split('T')[0],
            expiryDate: expiryDate.split('T')[0],
            verificationStatus: 'VERIFIED',
            documentRef: `DOC-MILL-${batchCode}`,
            isDemoNonFSSAI: true,
          },
        ],
        qr_code_string: `FARM-TRACER://BATCH/${batchCode}`,
      })
      .select('id')
      .single()
    );

    await this.insertEvent(transformEvent, insertedBatch.id);

    // Lineage is what makes the new batch traceable, so a failure here is reported.
    if (input.parentBatchIds.length > 0) {
      const parents = await must(
        'look up the parent batches',
        supabase.from('batches').select('id, batch_code').in('batch_code', input.parentBatchIds)
      );
      await must(
        'link the parent batches',
        supabase.from('batch_lineage').insert(
          input.parentBatchIds.map((parentCode) => ({
            parent_batch_id: parents?.find((p) => p.batch_code === parentCode)?.id ?? null,
            parent_batch_code: parentCode,
            child_batch_id: insertedBatch.id,
            child_batch_code: batchCode,
            transformation_type: 'MILLING_TRANSFORMATION',
            quantity: input.quantity,
            notes: input.notes,
          }))
        )
      );
      for (const parentCode of input.parentBatchIds) {
        await updateBatch(`mark ${parentCode} as used`, parentCode, { status: 'TRANSFORMED' });
      }
    }

    await audit({
      action: 'BATCH_TRANSFORMED',
      actor_name: input.processorName,
      actor_role: 'PROCESSOR',
      entity_type: 'BATCH',
      entity_id: batchCode,
      details: { parentBatchIds: input.parentBatchIds, outputQuantity: input.quantity },
    });

    this.notify();
    return this.getBatchById(batchCode) as Promise<Batch>;
  }

  public async receiveBatch(
    batchId: string,
    actorName: string,
    actorRole: StakeholderRole,
    orgName: string,
    location: string,
    notes?: string,
    evidence?: { previewUrl: string; captureType: 'PHOTO' | 'VIDEO' }
  ): Promise<Batch> {
    const timestamp = new Date().toISOString();
    const eventCode = uniqueCode('EVT-RCV');
    const evidenceCode = evidence ? uniqueCode('EVD-RCV') : '';

    const newEvidenceItem: EvidenceRecord | null = evidence
      ? {
          evidenceId: evidenceCode,
          eventId: eventCode,
          batchId,
          captureType: evidence.captureType,
          capturedAt: timestamp,
          capturedBy: actorName,
          captureLocation: location,
          previewUrl: evidence.previewUrl,
          uploadState: 'LOCAL_CAPTURED',
          verificationState: 'VERIFIED',
          metadata: {
            deviceCameraOnly: true,
            geoAccuracyMeters: 3.2,
            tamperProofHash: await sha256(evidence.previewUrl),
          },
        }
      : null;

    // Fetch existing batch
    const current = await this.getBatchById(batchId);
    const existingEvidences = current?.evidences || [];
    const updatedEvidences = newEvidenceItem ? [...existingEvidences, newEvidenceItem] : existingEvidences;

    // Update batch in Supabase
    const row = await updateBatch('receive the batch', batchId, {
        current_owner: orgName,
        current_owner_role: actorRole,
        current_location: location,
        status: actorRole === 'RETAILER' ? 'RETAILED' : 'ACTIVE',
        evidences: updatedEvidences,
      });

    // Insert supply chain event
    await must(
      'record the event',
      supabase.from('supply_chain_events').insert({
      batch_id: row.id,
      event_code: eventCode,
      batch_code: batchId,
      event_type: actorRole === 'RETAILER' ? 'RECEIVED' : 'COLLECTED',
      actor: actorName,
      actor_role: actorRole,
      organization: orgName,
      location,
      ...(await locate(location)),
      timestamp,
      quantity: current ? `${current.quantity} ${current.unit}` : undefined,
      notes: notes || `Custody received by ${actorRole} (${orgName}) at ${location}.`,
      verification_state: 'VERIFIED',
      evidence_ids: evidenceCode ? [evidenceCode] : [],
    })
    );

    // Log Audit Entry
    await audit({
      action: 'BATCH_RECEIVED',
      actor_name: actorName,
      actor_role: actorRole,
      entity_type: 'BATCH',
      entity_id: batchId,
      details: { organization: orgName, location },
    });

    this.notify();
    return this.getBatchById(batchId) as Promise<Batch>;
  }

  public async transferBatch(
    batchId: string,
    fromActor: string,
    fromRole: StakeholderRole,
    toRole: StakeholderRole,
    toOrgName: string,
    destinationLocation: string,
    transitNotes: string,
    evidence?: { previewUrl: string; captureType: 'PHOTO' | 'VIDEO' }
  ): Promise<Batch> {
    const timestamp = new Date().toISOString();
    const eventCode = uniqueCode('EVT-TRF');
    const evidenceCode = evidence ? uniqueCode('EVD-TRF') : '';

    const newEvidenceItem: EvidenceRecord | null = evidence
      ? {
          evidenceId: evidenceCode,
          eventId: eventCode,
          batchId,
          captureType: evidence.captureType,
          capturedAt: timestamp,
          capturedBy: fromActor,
          captureLocation: destinationLocation,
          previewUrl: evidence.previewUrl,
          uploadState: 'LOCAL_CAPTURED',
          verificationState: 'VERIFIED',
          metadata: {
            deviceCameraOnly: true,
            geoAccuracyMeters: 4.0,
            tamperProofHash: await sha256(evidence.previewUrl),
          },
        }
      : null;

    const current = await this.getBatchById(batchId);
    const existingEvidences = current?.evidences || [];
    const updatedEvidences = newEvidenceItem ? [...existingEvidences, newEvidenceItem] : existingEvidences;

    const row = await updateBatch('transfer the batch', batchId, {
        current_owner: toOrgName,
        current_owner_role: toRole,
        current_location: destinationLocation,
        status: toRole === 'TRANSPORTER' ? 'IN_TRANSIT' : 'ACTIVE',
        evidences: updatedEvidences,
      });

    await must(
      'record the event',
      supabase.from('supply_chain_events').insert({
      batch_id: row.id,
      event_code: eventCode,
      batch_code: batchId,
      event_type: 'TRANSFERRED',
      actor: fromActor,
      actor_role: fromRole,
      organization: current?.currentOwner || toOrgName,
      location: destinationLocation,
      ...(await locate(destinationLocation)),
      timestamp,
      quantity: current ? `${current.quantity} ${current.unit}` : undefined,
      notes: `Transferred to ${toRole} (${toOrgName}) at ${destinationLocation}. ${transitNotes}`,
      verification_state: 'VERIFIED',
      evidence_ids: evidenceCode ? [evidenceCode] : [],
    })
    );

    await audit({
      action: 'BATCH_TRANSFERRED',
      actor_name: fromActor,
      actor_role: fromRole,
      entity_type: 'BATCH',
      entity_id: batchId,
      details: { toRole, toOrgName, destinationLocation },
    });

    this.notify();
    return this.getBatchById(batchId) as Promise<Batch>;
  }

  public async assignStorageUnit(
    batchId: string,
    storageUnitId: string,
    operatorName: string,
    orgName: string,
    notes?: string
  ): Promise<Batch> {
    const unit = await this.getStorageUnit(storageUnitId);
    if (!unit) throw new Error(`Storage unit ${storageUnitId} not found`);

    const timestamp = new Date().toISOString();
    const eventCode = uniqueCode('EVT-STOR');

    const storageCondition: StorageCondition = {
      conditionId: uniqueCode('COND'),
      batchId,
      storageUnitId: unit.storageUnitId,
      storageUnitName: unit.name,
      location: unit.location,
      recordedAt: timestamp,
      temperature: (unit.safeTemperatureMin + unit.safeTemperatureMax) / 2,
      humidity: unit.safeHumidityMin ? (unit.safeHumidityMin + (unit.safeHumidityMax || 65)) / 2 : 55,
      powerStatus: unit.powerStatus,
      solarStatus: unit.solarStatus,
      conditionStatus: 'SAFE',
      notes: notes || `Assigned to ${unit.name}. Operating under ${unit.powerStatus} solar resilience mode.`,
      source: 'SIMULATED_SENSOR_NODE',
      demoState: 'DEMO_SIMULATED',
    };

    const row = await updateBatch('store the batch', batchId, {
        current_owner: orgName,
        current_owner_role: 'WAREHOUSE',
        current_location: unit.location,
        status: 'STORED',
        current_storage: storageCondition,
      });

    await must(
      'record the event',
      supabase.from('supply_chain_events').insert({
      batch_id: row.id,
      event_code: eventCode,
      batch_code: batchId,
      event_type: 'STORED',
      actor: operatorName,
      actor_role: 'WAREHOUSE',
      organization: orgName,
      location: unit.location,
      ...(await locate(unit.location)),
      timestamp,
      notes: `Batch placed into ${unit.name} (${unit.type}). Telemetry monitoring active.`,
      verification_state: 'VERIFIED',
      storage_condition: storageCondition,
    })
    );

    this.notify();
    return this.getBatchById(batchId) as Promise<Batch>;
  }

  public async recordStorageCondition(
    batchId: string,
    condition: {
      temperature: number;
      humidity: number;
      powerStatus: PowerSourceStatus;
      solarStatus: SolarGenerationStatus;
      conditionStatus: 'SAFE' | 'WARNING' | 'OUT_OF_RANGE';
      notes?: string;
    }
  ): Promise<Batch> {
    const timestamp = new Date().toISOString();
    const current = await this.getBatchById(batchId);
    if (!current) throw new Error(`Batch ${batchId} not found`);

    const newStorageCondition: StorageCondition = {
      conditionId: uniqueCode('COND'),
      batchId,
      storageUnitId: current.currentStorage?.storageUnitId || 'SU-SOLAR-04',
      storageUnitName: current.currentStorage?.storageUnitName || 'Solar Smart Storage',
      location: current.currentLocation,
      recordedAt: timestamp,
      temperature: condition.temperature,
      humidity: condition.humidity,
      powerStatus: condition.powerStatus,
      solarStatus: condition.solarStatus,
      conditionStatus: condition.conditionStatus,
      notes: condition.notes || 'Manual environmental inspection logged.',
      source: 'MANUAL_INSPECTION_RECORD',
      demoState: 'DEMO_SIMULATED',
    };

    const row = await updateBatch('record the reading', batchId, {
        current_storage: newStorageCondition,
      });

    await must(
      'record the event',
      supabase.from('supply_chain_events').insert({
      batch_id: row.id,
      event_code: uniqueCode('EVT-INSP'),
      batch_code: batchId,
      event_type: 'INSPECTED',
      actor: current.currentOwner,
      actor_role: current.currentOwnerRole,
      organization: current.currentOwner,
      location: current.currentLocation,
      ...(await locate(current.currentLocation)),
      timestamp,
      notes: `Storage condition logged: ${condition.temperature}°C, ${condition.humidity}% RH (${condition.conditionStatus}). ${condition.notes || ''}`,
      verification_state: 'VERIFIED',
      storage_condition: newStorageCondition,
    })
    );

    this.notify();
    return this.getBatchById(batchId) as Promise<Batch>;
  }

  public async addEvidenceToBatch(
    batchId: string,
    evidence: {
      previewUrl: string;
      captureType: 'PHOTO' | 'VIDEO';
      capturedBy: string;
      captureLocation: string;
      notes?: string;
    }
  ): Promise<EvidenceRecord> {
    const timestamp = new Date().toISOString();
    const evidenceCode = uniqueCode('EVD');

    const newEvidence: EvidenceRecord = {
      evidenceId: evidenceCode,
      eventId: uniqueCode('EVT-EVD'),
      batchId,
      captureType: evidence.captureType,
      capturedAt: timestamp,
      capturedBy: evidence.capturedBy,
      captureLocation: evidence.captureLocation,
      previewUrl: evidence.previewUrl,
      uploadState: 'LOCAL_CAPTURED',
      verificationState: 'VERIFIED',
      metadata: {
        deviceCameraOnly: true,
        geoAccuracyMeters: 3.0,
        tamperProofHash: await sha256(evidence.previewUrl),
      },
    };

    const current = await this.getBatchById(batchId);
    const updatedEvidences = [...(current?.evidences || []), newEvidence];

    const row = await updateBatch('attach the evidence', batchId, { evidences: updatedEvidences });

    this.notify();
    return newEvidence;
  }

  public async submitFeedback(
    batchId: string,
    feedback: {
      fromRole: StakeholderRole;
      toRole: StakeholderRole;
      category: 'QUALITY' | 'ACCURACY' | 'PACKAGING' | 'HANDLING' | 'TIMELINESS' | 'CONDITION' | 'TRACEABILITY' | 'OVERALL';
      score: number;
      comment: string;
      submittedBy: string;
    }
  ): Promise<FeedbackRecord> {
    const timestamp = new Date().toISOString();
    const feedbackCode = uniqueCode('FB');
    const feedbackRecord: FeedbackRecord = {
      feedbackId: feedbackCode,
      batchId,
      eventId: uniqueCode('EVT-FB'),
      fromRole: feedback.fromRole,
      toRole: feedback.toRole,
      submittedBy: feedback.submittedBy,
      category: feedback.category,
      score: feedback.score,
      comment: feedback.comment,
      createdAt: timestamp,
      status: 'PUBLISHED',
    };

    // 1. Insert into feedbacks table
    await must('save the feedback', supabase.from('feedbacks').insert({
      feedback_code: feedbackCode,
      batch_code: batchId,
      from_role: feedback.fromRole,
      to_role: feedback.toRole,
      submitted_by: feedback.submittedBy,
      category: feedback.category,
      score: feedback.score,
      comment: feedback.comment,
      status: 'PUBLISHED',
    }));

    // 2. Log Audit Entry
    await audit({
      action: 'FEEDBACK_SUBMITTED',
      actor_name: feedback.submittedBy,
      actor_role: feedback.fromRole,
      entity_type: 'FEEDBACK',
      entity_id: feedbackCode,
      details: { batchCode: batchId, score: feedback.score, category: feedback.category },
    });

    this.notify();
    return feedbackRecord;
  }

  public async submitConsumerFeedback(
    batchId: string,
    feedback: {
      category: 'QUALITY' | 'ACCURACY' | 'PACKAGING' | 'HANDLING' | 'TRACEABILITY' | 'OVERALL';
      score: number;
      comment: string;
      submittedBy?: string;
    }
  ): Promise<FeedbackRecord> {
    return this.submitFeedback(batchId, {
      fromRole: 'CONSUMER',
      toRole: 'RETAILER',
      category: feedback.category,
      score: feedback.score,
      comment: feedback.comment,
      submittedBy: feedback.submittedBy || 'Verified Consumer',
    });
  }

  public async verifyBatchAsAuthority(
    batchId: string,
    inspectorName: string,
    decision: VerificationState,
    auditNotes: string,
    contaminationSeverity?: 'LOW' | 'MEDIUM' | 'CRITICAL'
  ): Promise<Batch> {
    const timestamp = new Date().toISOString();
    const current = await this.getBatchById(batchId);
    if (!current) throw new Error(`Batch ${batchId} not found`);

    const contaminationFlag =
      decision === 'REJECTED' || decision === 'FLAGGED'
        ? {
            flagged: true,
            severity: contaminationSeverity || 'CRITICAL',
            reason: auditNotes,
            detectedAt: timestamp,
            actionRequired:
              decision === 'REJECTED'
                ? 'Batch quarantined and recalled from distribution.'
                : 'Batch flagged for immediate secondary lab testing.',
          }
        : undefined;

    const newStatus = decision === 'REJECTED' ? 'RECALLED' : decision === 'FLAGGED' ? 'ACTIVE' : current.status;

    const row = await updateBatch('save the inspection', batchId, {
        status: newStatus,
        contamination_flag: contaminationFlag || null,
      });

    await must(
      'record the event',
      supabase.from('supply_chain_events').insert({
      batch_id: row.id,
      event_code: uniqueCode('EVT-AUDIT'),
      batch_code: batchId,
      event_type: 'AUDITED',
      actor: inspectorName,
      actor_role: 'AUTHORITY',
      organization: 'State Food Safety Authority',
      location: current.currentLocation,
      ...(await locate(current.currentLocation)),
      timestamp,
      notes: `Regulatory inspection: ${decision}. ${auditNotes}`,
      verification_state: decision,
    })
    );

    await audit({
      action: 'AUTHORITY_VERIFICATION',
      actor_name: inspectorName,
      actor_role: 'AUTHORITY',
      entity_type: 'BATCH',
      entity_id: batchId,
      details: { decision, auditNotes, contaminationSeverity },
    });

    this.notify();
    return this.getBatchById(batchId) as Promise<Batch>;
  }

  public async getBatchTimeline(batchId: string): Promise<SupplyChainEvent[]> {
    try {
      const { data, error } = await supabase
        .from('supply_chain_events')
        .select('*')
        .eq('batch_code', batchId)
        .order('timestamp', { ascending: true });

      if (error || !data || data.length === 0) {
        const batch = await this.getBatchById(batchId);
        return batch?.events || [];
      }

      return data.map((e: any) => this.toEvent(e));
    } catch (err) {
      const batch = await this.getBatchById(batchId);
      return batch?.events || [];
    }
  }

  public async getBatchRouteLocations(
    batchId: string
  ): Promise<Array<{ stage: string; location: string; coordinates: { lat: number; lng: number }; actor: string; timestamp: string }>> {
    const timeline = await this.getBatchTimeline(batchId);
    return timeline.map((e) => ({
      stage: `${e.eventType} · ${e.actorRole}`,
      location: e.location,
      coordinates: e.coordinates || { lat: 19.88, lng: 74.47 },
      actor: `${e.actor} (${e.organization})`,
      timestamp: e.timestamp,
    }));
  }

  public async getBatchLineageGraph(
    batchId: string
  ): Promise<{ nodes: LineageNode[]; links: LineageLink[] }> {
    if (batchId === 'BIS-2026-092') {
      return {
        nodes: DEMO_LINEAGE_NODES,
        links: DEMO_LINEAGE_LINKS,
      };
    }

    const batch = await this.getBatchById(batchId);
    if (!batch) {
      return { nodes: [], links: [] };
    }

    // Dynamic Lineage Graph Builder from live DB
    const nodes: LineageNode[] = [];
    const links: LineageLink[] = [];

    // Stage 1: Origin Farm Node
    const farmNodeId = `node-${batch.batchId}-farm`;
    nodes.push({
      id: farmNodeId,
      batchId: batch.batchId,
      title: batch.originFarmerName || 'Origin Producer',
      type: 'RAW_MATERIAL',
      stage: 'Stage 1 · Farm Harvest',
      actor: batch.originFarmerName,
      organization: batch.origin,
      location: batch.origin,
      timestamp: batch.harvestDate || batch.createdAt.split('T')[0],
      score: 96,
      status: batch.contaminationFlag?.flagged ? 'Contamination Alert' : 'Verified Origin Harvest',
      quantity: `${batch.quantity} ${batch.unit}`,
      parents: [],
      children: [],
      notes: `Harvest record registered at verified coordinates.`,
      riskFlag: batch.contaminationFlag?.flagged ? 'CRITICAL_CONTAMINATION' : undefined,
    });

    let previousNodeId = farmNodeId;

    // Stage 2: Storage / Warehouse Node if applicable
    if (batch.currentStorage || batch.status === 'STORED') {
      const storageNodeId = `node-${batch.batchId}-storage`;
      nodes.push({
        id: storageNodeId,
        batchId: batch.batchId,
        title: batch.currentStorage?.storageUnitName || 'Solar Cold Vault',
        type: 'STORAGE',
        stage: 'Stage 2 · Solar Smart Cold Storage',
        actor: batch.currentOwner,
        organization: batch.currentLocation,
        location: batch.currentLocation,
        timestamp: batch.currentStorage?.recordedAt || batch.createdAt,
        score: batch.scoreBreakdown.totalScore,
        status: batch.currentStorage ? (batch.currentStorage.conditionStatus === 'SAFE' ? 'In safe range' : 'Out of range') : 'No reading yet',
        quantity: `${batch.quantity} ${batch.unit}`,
        parents: [previousNodeId],
        children: [],
        storageTelemetry: batch.currentStorage
          ? ({
              temperature: batch.currentStorage.temperature,
              humidity: batch.currentStorage.humidity,
              powerStatus: batch.currentStorage.powerStatus,
              solarStatus: batch.currentStorage.solarStatus,
              isSafe: batch.currentStorage.conditionStatus === 'SAFE',
            } as LineageNode['storageTelemetry'])
          : undefined,
        notes: `Solar-assisted climate control active.`,
      });

      links.push({
        source: previousNodeId,
        target: storageNodeId,
        label: 'Solar Storage Intake',
        type: 'SOLAR_INTAKE',
        animated: true,
      });

      previousNodeId = storageNodeId;
    }

    // Stage 3: Current Custody Node
    if (batch.status === 'RETAILED' || batch.currentOwnerRole === 'RETAILER') {
      const retailNodeId = `node-${batch.batchId}-retail`;
      nodes.push({
        id: retailNodeId,
        batchId: batch.batchId,
        title: batch.currentOwner || 'Retail Point',
        type: 'FINAL_PRODUCT',
        stage: 'Stage 4 · Retail & Consumer Shelf',
        actor: batch.currentOwner,
        organization: batch.currentOwner,
        location: batch.currentLocation,
        timestamp: batch.createdAt,
        score: batch.scoreBreakdown.totalScore,
        status: 'Retail Stocked',
        quantity: `${batch.quantity} ${batch.unit}`,
        parents: [previousNodeId],
        children: [],
        current: true,
        notes: 'Consumer QR verification active.',
      });

      links.push({
        source: previousNodeId,
        target: retailNodeId,
        label: 'Stocked on Shelf',
        type: 'DISTRIBUTION_PACK',
        animated: true,
      });
    }

    return { nodes, links };
  }

  /** Drops saved copies so the next read comes from the database. Unsynced batches are kept. */
  public async resetToDemoData(): Promise<void> {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('ft_live_') || key.startsWith('ft_cache_'))
      .forEach((key) => localStorage.removeItem(key));
    this.notify();
  }
}

export const traceService = new SupabaseTraceService();

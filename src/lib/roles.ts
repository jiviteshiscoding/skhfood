import { Factory, ShieldAlert, ShoppingBag, Store, Tractor, Truck, UserCog, Warehouse } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { StakeholderRole } from '../types';

export interface RoleInfo {
  role: StakeholderRole;
  title: string;
  purpose: string;
  icon: LucideIcon;
}

/** In supply-chain order: the first six physically hold the batch, the last two oversee it. */
export const ROLES: RoleInfo[] = [
  { role: 'FARMER', title: 'Farmer / FPO', purpose: 'Registers the harvest, its origin and field proof.', icon: Tractor },
  { role: 'MANDI', title: 'Mandi / APMC', purpose: 'Weighs, grades and allocates storage.', icon: Store },
  { role: 'WAREHOUSE', title: 'Solar storage', purpose: 'Logs temperature, humidity and battery reserve.', icon: Warehouse },
  { role: 'PROCESSOR', title: 'Processor / mill', purpose: 'Merges parent lots into a finished batch.', icon: Factory },
  { role: 'TRANSPORTER', title: 'Reefer transport', purpose: 'Records checkpoints and delivery handoffs.', icon: Truck },
  { role: 'RETAILER', title: 'Retailer', purpose: 'Receives stock and displays the public QR.', icon: ShoppingBag },
  { role: 'AUTHORITY', title: 'Safety regulator', purpose: 'Audits scores, flags lots and issues recalls.', icon: ShieldAlert },
  { role: 'ADMIN', title: 'System admin', purpose: 'Manages registries, organisations and simulation tools.', icon: UserCog },
];

export const roleInfo = (role?: StakeholderRole | string | null) =>
  ROLES.find((r) => r.role === role) ??
  (role === 'FACTORY' || role === 'MANUFACTURER'
    ? ROLES[3]
    : role === 'DISTRIBUTOR'
      ? ROLES[4]
      : undefined);

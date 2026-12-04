import {
  BookOpen,
  Car,
  Coffee,
  Dumbbell,
  Gamepad2,
  GraduationCap,
  PawPrint,
  Plane,
  Smartphone,
  Baby,
  Bus,
  Ellipsis,
  Gift,
  Heart,
  House,
  PiggyBank,
  Repeat,
  Shield,
  Shirt,
  ShoppingBag,
  Star,
  Undo2,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// Az adatbázisban tárolt ikonnevek (seed_ledger) → lucide ikonok.
const ICONS: Record<string, LucideIcon> = {
  food: Utensils,
  home: House,
  bus: Bus,
  star: Star,
  heart: Heart,
  shirt: Shirt,
  repeat: Repeat,
  gift: Gift,
  dots: Ellipsis,
  wallet: Wallet,
  bag: ShoppingBag,
  back: Undo2,
  shield: Shield,
  piggy: PiggyBank,
  car: Car,
  coffee: Coffee,
  plane: Plane,
  sport: Dumbbell,
  phone: Smartphone,
  pet: PawPrint,
  baby: Baby,
  book: BookOpen,
  game: Gamepad2,
  school: GraduationCap,
};

/** A választható ikonok nevei (a kategória-szerkesztőhöz). */
export const ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({ name, size = 24, className }: { name: string | null; size?: number; className?: string }) {
  const Icon = (name && ICONS[name]) || Ellipsis;
  return <Icon aria-hidden size={size} strokeWidth={2} className={className} />;
}

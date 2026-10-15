import type { Component } from "vue";
import {
	BadgeCheck, BadgeDollarSign, Bell, Bike, Box, Calendar, CalendarClock, Check, Clock, CreditCard,
	DollarSign, Eye, FileText, Globe, Image, KeyRound, Layers, LayoutDashboard, LifeBuoy, Mail,
	Map, MapPin, Megaphone, MessageSquare, MessagesSquare, Package, Pen, Pencil, Percent, Phone,
	Plus, Receipt, Settings, ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal, Star, Store, Tag,
	Tags, Ticket, Trash2, Truck, User, UserCog, UserPlus, Users, Wallet, X,
} from "lucide-vue-next";

// The icons a server-driven screen draws by NAME (`<LucideIcon name="Store">`) that
// ship in the main bundle. Every other Lucide name is LAZY: the full icon set is a
// separate chunk, fetched the first time a page asks for a name that is not here
// (core/utils/lazyIcons.ts).
//
// Why a list at all: `import * as icons from "lucide-vue-next"` — what LucideIcon did
// before 1.20.0 — defeats tree-shaking, so every host shipped all ~3,400 icons to the
// browser for the few dozen its menus and tables use. Named imports here are
// tree-shaken like any other.
//
// Picked from what servers actually send: the sidebar (dashboard, users, settings,
// store, orders), commerce (package, tag, truck, money), contact and status icons, and
// the row actions (eye, pen, trash). A lazy name still renders — after one fetch, with
// an empty box of the same size until then — so this list is about speed, not about
// what works.
//
// MIRRORED in the PHP half: `LucideIcons::EAGER` (src/enums/LucideIcons.php) documents
// which names are instant. Change one, change the other.
export const EAGER_ICONS: Readonly<Record<string, Component>> = Object.freeze({
	BadgeCheck, BadgeDollarSign, Bell, Bike, Box, Calendar, CalendarClock, Check, Clock, CreditCard,
	DollarSign, Eye, FileText, Globe, Image, KeyRound, Layers, LayoutDashboard, LifeBuoy, Mail,
	Map, MapPin, Megaphone, MessageSquare, MessagesSquare, Package, Pen, Pencil, Percent, Phone,
	Plus, Receipt, Settings, ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal, Star, Store, Tag,
	Tags, Ticket, Trash2, Truck, User, UserCog, UserPlus, Users, Wallet, X,
});

/** The eager names, for documentation and checks. */
export const EAGER_ICON_NAMES: readonly string[] = Object.freeze(Object.keys(EAGER_ICONS));

/** The bundled component for `name`, or null when it is lazy (or not an icon). */
export function eagerIcon(name: string | null | undefined): Component | null {
	return name && Object.prototype.hasOwnProperty.call(EAGER_ICONS, name) ? EAGER_ICONS[name] : null;
}

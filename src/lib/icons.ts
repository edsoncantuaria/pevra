// Ícones: lucide-static embutido (SVG importado como texto, sem CDN).
import calendarRange from 'lucide-static/icons/calendar-range.svg?raw';
import pkg from 'lucide-static/icons/package.svg?raw';
import users from 'lucide-static/icons/users.svg?raw';
import fileText from 'lucide-static/icons/file-text.svg?raw';
import banknote from 'lucide-static/icons/banknote.svg?raw';
import chart from 'lucide-static/icons/chart-column.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';
import forklift from 'lucide-static/icons/forklift.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import plus from 'lucide-static/icons/plus.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import chevronDown from 'lucide-static/icons/chevron-down.svg?raw';
import chevronLeft from 'lucide-static/icons/chevron-left.svg?raw';
import chevronRight from 'lucide-static/icons/chevron-right.svg?raw';
import ellipsis from 'lucide-static/icons/ellipsis.svg?raw';
import download from 'lucide-static/icons/download.svg?raw';
import camera from 'lucide-static/icons/camera.svg?raw';
import trash from 'lucide-static/icons/trash-2.svg?raw';
import undo from 'lucide-static/icons/undo-2.svg?raw';
import alert from 'lucide-static/icons/circle-alert.svg?raw';
import info from 'lucide-static/icons/info.svg?raw';
import logout from 'lucide-static/icons/log-out.svg?raw';
import printer from 'lucide-static/icons/printer.svg?raw';
import pencil from 'lucide-static/icons/pencil.svg?raw';
import archive from 'lucide-static/icons/archive.svg?raw';
import arrowRight from 'lucide-static/icons/arrow-right.svg?raw';
import wrench from 'lucide-static/icons/wrench.svg?raw';
import panelClose from 'lucide-static/icons/panel-left-close.svg?raw';
import panelOpen from 'lucide-static/icons/panel-left-open.svg?raw';
import calendarClock from 'lucide-static/icons/calendar-clock.svg?raw';
import receipt from 'lucide-static/icons/receipt-text.svg?raw';
import shield from 'lucide-static/icons/shield-check.svg?raw';
import circleCheck from 'lucide-static/icons/circle-check.svg?raw';
import eye from 'lucide-static/icons/eye.svg?raw';
import eyeOff from 'lucide-static/icons/eye-off.svg?raw';
import menu from 'lucide-static/icons/menu.svg?raw';
import fileDown from 'lucide-static/icons/file-down.svg?raw';
import database from 'lucide-static/icons/database.svg?raw';
import truck from 'lucide-static/icons/truck.svg?raw';
import keyRound from 'lucide-static/icons/key-round.svg?raw';

export const ICONS = {
  board: calendarRange, equipment: pkg, customers: users, rentals: fileText, charges: banknote, reports: chart, account: settings,
  brand: forklift, search, plus, x, check, chevronDown, chevronLeft, chevronRight, more: ellipsis, download, camera, trash, undo, alert, info,
  logout, printer, pencil, archive, arrowRight, wrench, panelClose, panelOpen, calendarClock, receipt, shield, circleCheck, eye, eyeOff, menu,
  fileDown, database, truck, key: keyRound,
} as const;
export type IconName = keyof typeof ICONS;

export type RoutePath =
  | '/'
  | '/beginner'
  | '/guide'
  | '/models'
  | '/choose-llm'
  | '/choose-chat-app'
  | '/download-llms'
  | '/servers'
  | '/leasing'
  | '/expert'
  | '/faq'
  | '/contact'
  | '/protocol'
  | '/registry'
  | '/transparency'
  | '/install'
  | '/guard'
  | '/diagnostic'
  | '/press'
  | '/terms'
  | '/privacy';

export const LIVE_ROUTES: RoutePath[] = [
  '/',
  '/beginner',
  '/guide',
  '/models',
  '/choose-llm',
  '/choose-chat-app',
  '/download-llms',
  '/servers',
  '/leasing',
  '/expert',
  '/faq',
  '/contact',
  '/protocol',
  '/registry',
  '/transparency',
  '/install',
  '/guard',
  '/diagnostic',
  '/press',
  '/terms',
  '/privacy',
];

export function normalizePath(pathname: string): RoutePath {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (LIVE_ROUTES.includes(cleaned as RoutePath)) {
    return cleaned as RoutePath;
  }
  return '/';
}

export const CORPORATE_INFO = {
  brand: 'openweightsource.com',
  entity: 'ShareWeaver LLC',
  entityType: 'Wyoming LLC',
  attribution: 'A product of ShareWeaver LLC. © 2026 ShareWeaver LLC. All rights reserved.',
  address: '30 N Gould St, Sheridan, WY 82801-6317, United States',
  email: 'info@shareweaverllc.com',
  briefEmail: 'mybrief@openweightsource.com',
  phoneDisplay: '+1 (307) 254-9813',
  phoneHref: 'tel:+13072549813',
  hours: 'Mon–Fri, 9:00 AM – 5:00 PM Central Time',
  effectiveDate: 'December 24, 2026',
} as const;

type Row=Record<string,any>;
export type DaySummary={reports:number;present:number;workers:number;marked:number;equipment:number;withoutReport:number;progress:number;planned:number;gap:number;late:Row[]};
export type AttentionItem={key:string;tone:'red'|'amber'|'blue';icon:string;section:string;title:string;detail:string};
export type NotificationGroup<T>={key:string;title:string;work:string;items:T[];unread:number;latest:string};
export function pickActiveWork<T extends Record<string,any>>(works:T[]|null|undefined,savedId:unknown):T|null;
export function daySummary(data:Row|null|undefined,metrics:Row|null|undefined,today:string):DaySummary;
export function attentionItems(summary:DaySummary,upcoming:Row[],access?:{equipos?:boolean;avance?:boolean;asistencia?:boolean}):AttentionItem[];
export function gapLabel(progress:number,planned:number,hasPlan?:boolean):string;
export function groupNotifications<T extends {created_at:string;asunto?:string;obra_nombre?:string;evento_codigo?:string;leida_at?:string|null}>(items:T[],today:string):{label:string;groups:NotificationGroup<T>[]}[];

type Row=Record<string,any>;
export type ComplianceState='atrasado'|'pendiente'|'opcional'|'completado';
export type ComplianceItem=Row&{id:number;form:Row|null;title:string;status:ComplianceState;due:string};
export const COMPLIANCE_LABELS:Record<ComplianceState,string>;
export function complianceDay(date?:Date):string;
export function compliancePeriodStart(frequency:string,now?:Date):string;
export function complianceDueText(assignment:Row):string;
export function complianceStatus(assignment:Row,logs?:Row[],responses?:Row[],now?:Date):ComplianceState;
export function complianceSummary(assignments?:Row[],logs?:Row[],responses?:Row[],forms?:Row[],now?:Date):{items:ComplianceItem[];todo:number};

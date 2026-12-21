type Row=Record<string,any>;
export function hasPileControl(row:Row):boolean;
export function hasPileComment(row:Row):boolean;
export function pileControlIssue(row:Row):string;
export function pileSummary(row:Row,volume?:string):string;
export function pileExpanded(row:Row,override?:boolean):boolean;

type Row=Record<string,any>;
type Crew=Record<string,any>;
export function crewChoiceNeeded(crews?:Crew[]):boolean;
export function crewForNewPile(rows?:Row[],crews?:Crew[]):string;
export function missingCrewPiles(rows?:Row[],crews?:Crew[]):Row[];
export function crewName(crews?:Crew[],crewId?:unknown):string;
export function pilesByCrew(rows?:Row[],crews?:Crew[]):{id:string;nombre:string;count:number}[];

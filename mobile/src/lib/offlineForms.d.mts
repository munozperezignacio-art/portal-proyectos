export function fieldsOf(form:any):any[];
export function formSection(form:any):string;
export function createDailyRefresh(options:any):(force?:boolean)=>Promise<any>;
export function createChunkStorage(storage:any,uuid:()=>string):{getItem(key:string):Promise<string|null>;setItem(key:string,value:string):Promise<void>};
export function createFormStore(options:any):{
 read():Promise<any>;catalog(bundles:any[],partial?:boolean):Promise<void>;
 start(bundle:any,context:any):Promise<any>;edit(id:string,answers:any,context?:any):Promise<any>;
 finalize(id:string):Promise<any>;sync():Promise<number>;
};
export function downloadCatalog(options:{forms:any[];previous?:any[];load:(form:any)=>Promise<any>;save:(catalog:any[],partial:boolean)=>Promise<void>;concurrency?:number;every?:number;progress?:(done:number,total:number)=>void}):Promise<{catalog:any[];failed:{id:any;message:string}[]}>;

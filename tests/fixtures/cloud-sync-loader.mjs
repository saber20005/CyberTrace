const sdk=new URL('./cloud-sync-sdk.mjs',import.meta.url).href;
export async function resolve(specifier,context,next){
 if((context.parentURL?.endsWith('/src/utils/cloudProgress.js')&&['firebase/firestore','../firebase.js','./firestoreClient.js'].includes(specifier))||(context.parentURL?.endsWith('/src/utils/cloudSyncPreferences.js')&&specifier==='../firebase.js'))return{url:sdk,shortCircuit:true};
 return next(specifier,context);
}

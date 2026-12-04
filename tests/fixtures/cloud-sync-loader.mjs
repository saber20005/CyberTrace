const sdk=new URL('./cloud-sync-sdk.mjs',import.meta.url).href;
export async function resolve(specifier,context,next){
 if(context.parentURL?.endsWith('/src/utils/cloudProgress.js')&&['firebase/firestore','../firebase.js'].includes(specifier))return{url:sdk,shortCircuit:true};
 return next(specifier,context);
}

const auth=new URL('./linked-store-auth.mjs',import.meta.url).href;
const store=new URL('./linked-store-firestore.mjs',import.meta.url).href;
export async function resolve(specifier,context,next){
  if(context.parentURL?.endsWith('/src/blackbox/backend.js')){
    if(['firebase/app','firebase/auth'].includes(specifier))return {url:auth,shortCircuit:true};
    if(specifier==='firebase/firestore')return {url:store,shortCircuit:true};
  }
  return next(specifier,context);
}

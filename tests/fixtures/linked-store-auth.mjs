export const state={apps:[],auth:{currentUser:null},imports:0,reads:0,subscriptions:[],writes:[],readGate:null};
export const getApps=()=>state.apps;
export function initializeApp(options,name){const app={options,name};state.apps.push(app);return app;}
export const getAuth=()=>state.auth;
export const setPersistence=async()=>{};
export const browserLocalPersistence={};
export const onAuthStateChanged=(auth,callback)=>{callback(auth.currentUser);return ()=>{};};
export const signOut=async auth=>{auth.currentUser=null;};

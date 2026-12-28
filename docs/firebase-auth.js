import {FIREBASE_CONFIG} from './firebase-config.js';

let connection;
async function connect(){
 if(!connection)connection=(async()=>{
  const base='https://www.gstatic.com/firebasejs/11.10.0/';
  const [app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
  const firebase=app.getApps().length?app.getApp():app.initializeApp(FIREBASE_CONFIG);
  return {auth,client:auth.getAuth(firebase)};
 })().catch(err=>{connection=null;throw err});
 return connection;
}
export async function watchTeacher(callback){
 const {auth,client}=await connect();
 return auth.onAuthStateChanged(client,u=>callback(u&&u.emailVerified&&u.providerData.some(p=>p.providerId==='google.com')?u:null));
}
export async function signInTeacher(){
 const {auth,client}=await connect();
 const provider=new auth.GoogleAuthProvider();
 provider.setCustomParameters({prompt:'select_account'});
 return auth.signInWithPopup(client,provider);
}
export async function signOutTeacher(){const {auth,client}=await connect();await auth.signOut(client)}
export function firebaseMessage(e){
 const code=e?.code||'';
 if(code.includes('unauthorized-domain'))return 'Domain SejarahOne belum dibenarkan dalam Firebase Authentication. Hubungi pengurus SejarahOne.';
 if(code.includes('operation-not-allowed'))return 'Google Login belum diaktifkan dalam Firebase Authentication.';
 if(code.includes('popup-closed'))return 'Tetingkap Google ditutup. Cuba lagi.';
 if(code.includes('popup-blocked'))return 'Benarkan tetingkap timbul Google dan cuba lagi.';
 return 'Google Login tidak dapat dihubungi. Semak sambungan dan cuba semula.';
}

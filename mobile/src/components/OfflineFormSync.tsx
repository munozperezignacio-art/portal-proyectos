import {useEffect} from 'react';
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {useAuth} from '@/auth/AuthProvider';
import {formsFor,online,downloadForms,canReadForms} from '@/lib/formService';
export function OfflineFormSync(){
 const {profile}=useAuth();
 useEffect(()=>{
  if(!profile)return;
  let active=true;
  const attempt=()=>{void(async()=>{
   if(!active||AppState.currentState!=='active'||!await online())return;
   // Outbox delivery must not wait for the daily catalogue or be blocked by its failure.
   await Promise.allSettled([formsFor(profile).sync(),...(canReadForms(profile)?[downloadForms(profile)]:[])]);
  })().catch(()=>{});};
  const off=NetInfo.addEventListener(n=>{if(n.isConnected&&n.isInternetReachable!==false)attempt();});
  const listener=AppState.addEventListener('change',s=>{if(s==='active')attempt();});
  attempt();
  return()=>{active=false;off();listener.remove();};
 },[profile]);
 return null;
}

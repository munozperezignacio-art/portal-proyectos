import {useEffect} from 'react';
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {useAuth} from '@/auth/AuthProvider';
import {formsFor,online} from '@/lib/formService';
export function OfflineFormSync(){
 const {profile}=useAuth();
 useEffect(()=>{if(!profile)return;let active=true;const sync=async()=>{if(active&&await online())await formsFor(profile).sync();};const attempt=()=>{void sync().catch(()=>{});};const off=NetInfo.addEventListener(n=>{if(n.isConnected&&n.isInternetReachable!==false)attempt();});const listener=AppState.addEventListener('change',s=>{if(s==='active')attempt();});const timer=setInterval(attempt,15000);return()=>{active=false;off();listener.remove();clearInterval(timer);};},[profile]);
 return null;
}

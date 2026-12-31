import React,{createContext,useContext,useEffect,useState,useCallback,useRef} from 'react';
import {useAuth} from './AuthContext';
import {apiService} from '../services/api';
const RegionContext=createContext(null);
export function RegionProvider({children}){
  const {currentUser,setCurrentUser}=useAuth();
  const [settings,setSettings]=useState(null);
  const [error,setError]=useState('');
  const request=useRef(0);
  const refresh=useCallback(async()=>{
    const id=++request.current;
    if(!currentUser){setSettings(null);setError('');return null;}
    const token=localStorage.getItem('hms_token');
    const stillCurrent=()=>id===request.current&&token===localStorage.getItem('hms_token');
    try{const data=await apiService.getSettings();if(!stillCurrent())return null;setSettings(data);setError('');return data;}
    catch(err){
      if(!stillCurrent())return null;
      setSettings(null);
      if(err.status===401){localStorage.removeItem('hms_token');localStorage.removeItem('hms_user');setCurrentUser(null);setError('');}
      else setError(err.message||'Settings unavailable');
      return null;
    }
  },[currentUser,setCurrentUser]);
  useEffect(()=>{refresh();if(!currentUser)return;const timer=setInterval(refresh,60000);return ()=>clearInterval(timer);},[refresh,currentUser]);
  const money=(amount)=>settings&&typeof amount==='number'?new Intl.NumberFormat(settings.locale,{style:'currency',currency:settings.currency}).format(amount):'Unavailable';
  return <RegionContext.Provider value={{settings,error,refresh,money}}>{children}</RegionContext.Provider>;
}
export const useRegion=()=>useContext(RegionContext);

import React, {useState} from "react";
import axios from "axios";
const API="http://localhost:3000";
export function captureDeviceLocation(){return new Promise((resolve,reject)=>{
 if(!navigator.geolocation){reject(new Error("Geolocation is unavailable on this device."));return;}
 navigator.geolocation.getCurrentPosition(p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy_meters:p.coords.accuracy}),e=>reject(new Error(e.code===1?"Location permission denied. Enable location access in system settings.":e.message||"Location unavailable")),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});}
export function LocationMap({point}){
 if(!point)return <p style={{color:"#9eacc7"}}>Location not available.</p>;
 const {latitude,longitude,accuracy_meters}=point;
 const url=`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
 const delta=0.006;const bbox=`${longitude-delta},${latitude-delta},${longitude+delta},${latitude+delta}`;const embed=`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${latitude}%2C${longitude}`;
 return <div style={{fontSize:13,color:"#cbd5e1",lineHeight:1.7}}><iframe title="Current location map" src={embed} loading="lazy" referrerPolicy="no-referrer" style={{width:"100%",height:190,border:0,borderRadius:9,marginTop:10}}/><div>Coordinates: {latitude.toFixed(5)}, {longitude.toFixed(5)}</div><div>Reported accuracy: ±{Math.round(accuracy_meters)} m</div><a href={url} target="_blank" rel="noopener noreferrer" style={{color:"#93c5fd"}}>View current position on map</a></div>;
}
export default function LocationCapture({assignmentId,token,stage="setup",onSaved}){
 const[point,setPoint]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const get=async()=>{setBusy(true);setError("");try{setPoint(await captureDeviceLocation())}catch(e){setError(e.message)}finally{setBusy(false)}};
 const confirm=async()=>{if(!point)return;setBusy(true);setError("");try{const r=await axios.post(`${API}/api/interviews/assignments/${assignmentId}/location/${stage}`,point,{headers:{Authorization:`Bearer ${token}`}});onSaved?.(r.data.location)}catch(e){setError(e.response?.data?.detail||e.message)}finally{setBusy(false)}};
 return <section style={{padding:15,marginTop:18,border:"1px solid #405577",borderRadius:12,background:"#0c1a30",color:"white"}}><b>Location verification</b><p style={{fontSize:12,color:"#a8b7d0"}}>With your permission, capture your current device-reported location. Accuracy may vary. The interviewer will see the comparison.</p><button type="button" disabled={busy} onClick={get} style={{padding:"10px 14px",borderRadius:9,background:"#315bb3",color:"white",border:0}}>{busy?"Locating...":"Get Current Location"}</button>{point&&<><LocationMap point={point}/><button type="button" disabled={busy} onClick={confirm} style={{marginTop:10,padding:"10px 14px",borderRadius:9,background:"#137e5c",color:"white",border:0}}>Confirm Location</button></>}{error&&<p style={{color:"#fca5a5"}}>{error}</p>}</section>;
}

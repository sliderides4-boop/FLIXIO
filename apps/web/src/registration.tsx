import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Check,Lock,Mail} from 'lucide-react'
import type {Session,SupabaseClient} from '@supabase/supabase-js'
type Mode='login'|'signup'|'forgot'|'resend'|'recovery'
type Callback={kind:'none'|'confirmed'|'invalid'|'recovery';access?:string;refresh?:string}
export function readAuthCallback():Callback{
 const url=new URL(window.location.href),q=url.searchParams.get('auth'),hash=new URLSearchParams(url.hash.slice(1))
 const callback=q==='confirmed'||q==='recovery'||hash.has('access_token')||hash.has('refresh_token')||hash.has('error_code')||hash.has('error')
 if(!callback)return {kind:'none'}
 if(hash.has('error')||hash.has('error_code')||url.searchParams.has('error'))return {kind:'invalid'}
 if(q==='recovery'&&hash.get('type')==='recovery'&&hash.get('access_token')&&hash.get('refresh_token'))return {kind:'recovery',access:hash.get('access_token')!,refresh:hash.get('refresh_token')!}
 if(q==='confirmed')return {kind:'confirmed'}
 return {kind:'invalid'}
}
function clearCallback(){
 const url=new URL(window.location.href);url.searchParams.delete('auth');url.searchParams.delete('error');url.searchParams.delete('error_code');url.searchParams.delete('error_description');url.hash=''
 window.history.replaceState(null,'',url.pathname+url.search)
}
const redirect=(kind:'confirmed'|'recovery')=>window.location.origin+'/?auth='+kind
const MIN=10
export function RegistrationPanel({client,session,onSession,callback,onFinishRecovery}:{client:SupabaseClient;session:Session|null;onSession:(s:Session|null)=>void;callback:Callback;onFinishRecovery:()=>void}){
 const [mode,setMode]=useState<Mode>(callback.kind==='recovery'?'recovery':'login')
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[repeat,setRepeat]=useState(''),[busy,setBusy]=useState(callback.kind==='recovery'),[notice,setNotice]=useState(callback.kind==='confirmed'?'Email confirmation link opened. Sign in to continue.':callback.kind==='invalid'?'This email link is invalid or expired. Request a new link.':''),[error,setError]=useState(''),[consent,setConsent]=useState(false)
 const handled=useRef(false),heading=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{
  if(handled.current||callback.kind==='none')return
  handled.current=true;clearCallback()
  const kind=callback.kind;callback.kind='none'
  if(kind==='recovery'){
   const access_token=callback.access!,refresh_token=callback.refresh!
   // Remove credentials from the callback object and URL; never keep them in browser storage.
   callback.access=undefined;callback.refresh=undefined
   void client.auth.setSession({access_token,refresh_token}).then(({data,error})=>{
    if(error||!data.session){setError('The reset link is invalid or expired. Request another one.');setMode('forgot');onFinishRecovery()}
    else onSession(data.session)
   }).catch(()=>{setError('Could not open the reset link. Request another one.');setMode('forgot');onFinishRecovery()}).finally(()=>setBusy(false))
  }
 },[client,callback,onSession,onFinishRecovery])
 function choose(next:Mode){setMode(next);setPassword('');setRepeat('');setConsent(false);setError('');setNotice('');requestAnimationFrame(()=>heading.current?.focus())}
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy)return
  setError('');setNotice('')
  if((mode==='signup'||mode==='recovery')&&(password.length<MIN||password!==repeat)){setError('Use at least 10 characters and matching passwords.');return}
  if(mode==='signup'&&!consent){setError('Confirm the community guidelines to continue.');return}
  setBusy(true)
  try{
   if(mode==='login'){
    const result=await client.auth.signInWithPassword({email:email.trim(),password})
    if(result.error){setError('Sign-in failed. Check your email and password, or confirm your email.');return}
    if(!result.data.user?.email_confirmed_at){await client.auth.signOut({scope:'local'});setError('Confirm your email before signing in.');return}
    onSession(result.data.session)
   }else if(mode==='signup'){
    const result=await client.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:redirect('confirmed')}})
    if(result.error)throw result.error
    if(result.data.session){await client.auth.signOut({scope:'local'});setError('Email verification is temporarily unavailable. Please try again later.');return}
    setNotice('Check your inbox for a confirmation link. If you already have an account, sign in or reset your password.');setMode('login')
   }else if(mode==='forgot'){
    const result=await client.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirect('recovery')})
    if(result.error)throw result.error
    setNotice('If an account exists for that email, a reset link will be sent. Check your inbox and spam folder.');setMode('login')
   }else if(mode==='resend'){
    const result=await client.auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:redirect('confirmed')}})
    if(result.error)throw result.error
    setNotice('If confirmation is still needed, a new link will be sent. Check your inbox and spam folder.');setMode('login')
   }else{
    if(!session)throw Error('Reset session expired')
    const result=await client.auth.updateUser({password})
    if(result.error)throw result.error
    await client.auth.signOut({scope:'local'});onSession(null);onFinishRecovery();setMode('login');setNotice('Password updated. Sign in with your new password.')
   }
  }catch(cause){
   const code=(cause as {code?:string;status?:number})?.code,status=(cause as {status?:number})?.status
   if(status===429||code==='over_email_send_rate_limit')setError('Too many email requests. Wait a minute before trying again.')
   else if(mode==='recovery')setError('Password could not be updated. Try another password or request a new reset link.')
   else if(mode==='signup'||mode==='forgot'||mode==='resend')setError('Email request could not be completed. Check the address and try again later.')
   else setError('Unable to reach the sign-in service.')
  }finally{setBusy(false);setPassword('');setRepeat('')}
 }
 return <section className="auth-card panel" aria-label="Sign in to connected staging">
  <span className="eyebrow">JOIN THE CREATIVE COMMUNITY</span>
  <h2 ref={heading} tabIndex={-1}>{mode==='signup'?'Create your account.':mode==='forgot'?'Reset your password.':mode==='resend'?'Confirm your email.':mode==='recovery'?'Choose a new password.':'Welcome back.'}</h2>
  <p>{mode==='signup'?'Create a free account with your email. Verify it to join the moderated community.':mode==='forgot'?'Get a secure password-reset link by email.':mode==='resend'?'Request a fresh confirmation link.':mode==='recovery'?'Set a new password for your account.':'Sign in to create, watch and vote on films.'}</p>
  {notice&&<p className="auth-feedback" role="status"><Check size={17}/>{notice}</p>}
  <form className="auth-form" onSubmit={submit}>
   {mode!=='recovery'&&<label>Email<input required type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>}
   {mode==='recovery'&&session?.user.email&&<p className="auth-feedback"><Mail size={16}/>Resetting {session.user.email}</p>}
   {['login','signup','recovery'].includes(mode)&&<label>{mode==='recovery'?'New password':'Password'}<input required type="password" minLength={mode==='login'?undefined:MIN} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'} placeholder={mode==='login'?'Enter your password':'At least 10 characters'} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>}
   {(mode==='signup'||mode==='recovery')&&<label>Confirm password<input required type="password" minLength={MIN} maxLength={128} autoComplete="new-password" value={repeat} onChange={e=>setRepeat(e.target.value)} disabled={busy}/></label>}
   {mode==='signup'&&<label className="auth-consent"><input required type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/><span>I will respect other creators, share only content I have rights to, and follow content moderation.</span></label>}
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="primary" disabled={busy||(mode==='recovery'&&!session)}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='forgot'?'Send reset link':mode==='resend'?'Resend confirmation':mode==='recovery'?'Update password':'Sign in'}<ArrowUpRight size={17}/></button>
  </form>
  {mode==='login'?<div className="auth-links"><button className="outline" onClick={()=>choose('signup')} disabled={busy}>Create an account</button><div><button className="unfold-plain" onClick={()=>choose('forgot')} disabled={busy}>Forgot password?</button><button className="unfold-plain" onClick={()=>choose('resend')} disabled={busy}>Resend confirmation</button></div></div>:mode!=='recovery'&&<button className="unfold-plain auth-back" disabled={busy} onClick={()=>choose('login')}>Back to sign in</button>}
  <p className="auth-note"><Lock size={15}/> Verified email required. Posts are reviewed before other members can see them.</p>
 </section>
}

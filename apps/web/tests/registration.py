"""Registration, resend and reset journeys over mocked Auth; no real emails or accounts."""
import os,json,time,base64
from playwright.sync_api import sync_playwright,expect
BASE=os.environ.get('FLIXIO_TEST_URL','http://127.0.0.1:4176')
UID='00000000-0000-4000-8000-000000000001'
def b64(v):return base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip('=')
token=b64({'typ':'JWT','alg':'HS256'})+'.'+b64({'sub':UID,'exp':int(time.time())+3600,'role':'authenticated'})+'.test'
user={'id':UID,'aud':'authenticated','role':'authenticated','email':'creator@example.invalid','email_confirmed_at':'2026-12-29T00:00:00Z','app_metadata':{'provider':'email','providers':['email']},'user_metadata':{},'created_at':'2026-12-29T00:00:00Z'}
cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,PUT,GET,OPTIONS'}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':320,'height':740},is_mobile=True,has_touch=True)
 calls=[];errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('**/api/public-config',lambda r:r.fulfill(json={'supabase_url':'https://demo.supabase.co','publishable_key':'sb_publishable_dummy','closed_preview':True}))
 def auth(r):
  if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=cors)
  calls.append((r.request.method,r.request.url,r.request.post_data_json if r.request.post_data else None))
  u=r.request.url
  if '/signup' in u:return r.fulfill(json={**user,'email_confirmed_at':None},headers=cors)
  if '/resend' in u or '/recover' in u:return r.fulfill(json={},headers=cors)
  if '/logout' in u:return r.fulfill(status=204,headers=cors)
  if '/token?' in u:return r.fulfill(json={'access_token':token,'token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'refresh_token':'mock-refresh','user':user},headers=cors)
  return r.fulfill(json=user,headers=cors)
 page.route('https://demo.supabase.co/auth/v1/**',auth)
 page.route('**/api/posts?**',lambda r:r.fulfill(json=[]))
 page.goto(BASE)
 page.get_by_role('button',name='Create an account').click()
 expect(page.get_by_role('heading',name='Create your account.')).to_be_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.get_by_label('Email',exact=True).fill(user['email'])
 page.get_by_label('Password',exact=True).fill('secure-demo-123')
 page.get_by_label('Confirm password').fill('different-123')
 page.get_by_role('checkbox').check()
 page.get_by_role('button',name='Create account',exact=True).click()
 expect(page.get_by_role('alert')).to_contain_text('matching passwords')
 assert not calls
 page.get_by_label('Confirm password').fill('secure-demo-123')
 page.get_by_role('button',name='Create account',exact=True).click()
 expect(page.get_by_role('status')).to_contain_text('Check your inbox')
 assert len([c for c in calls if '/signup' in c[1]])==1
 signup=next(c for c in calls if '/signup' in c[1]);assert signup[2]['email']==user['email'] and 'redirect_to=' in signup[1]
 page.get_by_role('button',name='Resend confirmation').click()
 page.get_by_role('button',name='Resend confirmation',exact=True).click()
 expect(page.get_by_role('status')).to_contain_text('new link will be sent')
 page.get_by_role('button',name='Forgot password?').click()
 page.get_by_role('button',name='Send reset link').click()
 expect(page.get_by_role('status')).to_contain_text('reset link will be sent')
 page.goto(BASE+'/?auth=confirmed#access_token=unused&refresh_token=unused&type=signup')
 expect(page.get_by_role('status')).to_contain_text('Email confirmation link opened')
 assert 'access_token' not in page.url and 'auth=' not in page.url
 page.goto(BASE+'/?auth=recovery#access_token='+token+'&refresh_token=mock-refresh&type=recovery')
 expect(page.get_by_role('heading',name='Choose a new password.')).to_be_visible()
 expect(page.get_by_label('New password',exact=True)).to_be_enabled()
 assert 'access_token' not in page.url and 'auth=' not in page.url
 page.get_by_label('New password',exact=True).fill('new-password-123')
 page.get_by_label('Confirm password').fill('new-password-123')
 page.get_by_role('button',name='Update password').click()
 expect(page.get_by_role('status')).to_contain_text('Password updated')
 assert any(c[0]=='PUT' and '/user' in c[1] and c[2]['password']=='new-password-123' for c in calls)
 assert not page.evaluate("Object.keys(localStorage).some(x=>x.includes('auth-token'))")
 assert not errors,errors
 b.close()
print('Registration form, confirmation/resend, recovery callback and no persistent credentials passed')

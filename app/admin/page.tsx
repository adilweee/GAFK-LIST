import { createAdminClient } from '@/lib/supabase-admin';
import { currentProfile } from '@/lib/auth';
import { canAccessAdmin, hasPermission } from '@/lib/permissions';
import { allRows } from '@/lib/db-pagination';
import AdminSubmissionActions from '@/components/AdminSubmissionActions';
import UserRoleManager from '@/components/UserRoleManager';
import CustomRoleManager from '@/components/CustomRoleManager';
import PlacedLevelManager from '@/components/PlacedLevelManager';
import PointsRecalculator from '@/components/PointsRecalculator';
import MaintenanceToggle from '@/components/MaintenanceToggle';
import { isMaintenanceEnabled } from '@/lib/site-settings';
import AnnouncementForm from '@/components/AnnouncementForm';
import SiteResetButton from '@/components/SiteResetButton';
import SnapshotButton from '@/components/SnapshotButton';
import ReportManager from '@/components/ReportManager';
import RecordManager from '@/components/RecordManager';
import PendingPlacementQueue from '@/components/PendingPlacementQueue';

export default async function Admin() {
  const profile = await currentProfile();
  if (!canAccessAdmin(profile) || !profile) return <main className="wrap"><h1>403</h1><p>Admin access required.</p></main>;
  const can = (permission: string) => hasPermission(profile, permission);
  const owner = profile.role === 'owner';
  const db = createAdminClient();
  const [submissionsResult, queueResult, placedResult, playersResult, rolesResult, assignmentsResult, reportsResult, activityResult] = await Promise.all([
    can('submissions.review') ? db.from('submissions').select('*, profiles!submissions_submitter_id_fkey(username)').eq('status','pending').order('created_at',{ascending:false}) : Promise.resolve({data:[]}),
    can('levels.place') ? db.from('levels').select('*').eq('status','active').is('placement',null).order('created_at') : Promise.resolve({data:[]}),
    ['levels.place','levels.aredl','levels.edit','levels.delete','levels.feature'].some(can) ? db.from('levels').select('id,name,creator,placement,points,aredl_placement,list_percent_value').eq('status','active').not('placement','is',null).order('placement') : Promise.resolve({data:[]}),
    owner ? allRows((from,to)=>db.from('profiles').select('id,username,role,points,banned_at').order('username').range(from,to)) : Promise.resolve({data:[]}),
    owner ? db.from('custom_roles').select('*').order('name') : Promise.resolve({data:[],error:null}),
    owner ? allRows((from,to)=>db.from('profile_custom_roles').select('profile_id,role_id').order('profile_id').order('role_id').range(from,to)) : Promise.resolve({data:[],error:null}),
    can('reports.resolve') ? db.from('reports').select('id,reason,status,comment_id,created_at,profiles!reports_reporter_id_fkey(username)').order('created_at',{ascending:false}).limit(100) : Promise.resolve({data:[]}),
    owner ? db.from('activity_log').select('action,target_type,target_id,detail,created_at,profiles(username)').order('created_at',{ascending:false}).limit(30) : Promise.resolve({data:[]}),
  ]);
  let records: any[] = [];
  if (can('records.manage') || can('levels.verifier')) {
    for (let offset=0; ; offset+=500) {
      const { data, error } = await db.from('records').select('id,level_id,player_id,proof_url,record_type,progress_percent,created_at,profiles!records_player_id_fkey(username),levels!records_level_id_fkey(name,verifier)').order('created_at',{ascending:false}).range(offset,offset+499);
      if (error || !data?.length) break;
      records.push(...data);
      if (data.length<500) break;
    }
  }
  const maintenance = can('site.maintenance') ? await isMaintenanceEnabled() : false;
  return <main className="wrap">
    <div className="page-heading" id="overview"><span className="pill">{owner?'Owner':'Staff'}</span><h1>Admin</h1><p className="muted">Review, placement and site management.</p></div>
    <nav className="admin-section-nav"><a href="#overview">Overview</a>
      {can('submissions.review')&&<a href="#submissions">Submissions</a>}
      {(can('records.manage')||can('levels.verifier'))&&<a href="#records">Records</a>}
      {can('levels.place')&&<a href="#placement">Placement</a>}
      {['levels.place','levels.aredl','levels.edit','levels.delete','levels.feature'].some(can)&&<a href="#placed-levels">Levels</a>}
      {['site.maintenance','site.reset','announcements.manage'].some(can)&&<a href="#site">Site</a>}
      {can('reports.resolve')&&<a href="#reports">Reports</a>}
      {owner&&<><a href="#roles">Roles</a><a href="#users">Users</a><a href="#activity">Activity</a></>}
    </nav>
    {can('submissions.review')&&<section className="admin-section" id="submissions"><h2>Submission Review</h2>
      {!submissionsResult.data?.length?<p className="muted">No pending submissions.</p>:submissionsResult.data.map((s:any)=><article className="card" key={s.id}><b>{s.level_name}</b><p className="muted">Level ID {s.gd_level_id} · Creator: {s.creator||'Unknown'} · Submitted by {s.profiles?.username||'Unknown'}</p><a className="btn secondary" href={s.youtube_url} target="_blank" rel="noreferrer">Watch proof</a><AdminSubmissionActions submissionId={s.id}/></article>)}
    </section>}
    {(can('records.manage')||can('levels.verifier'))&&<RecordManager records={records} canDelete={can('records.manage')} canEdit={can('levels.verifier')}/>}
    {owner&&<CustomRoleManager roles={(rolesResult.data??[]) as any} players={(playersResult.data??[]) as any} assignments={(assignmentsResult.data??[]) as any} ready={!rolesResult.error&&!assignmentsResult.error}/>}
    {owner&&<div id="users"><UserRoleManager players={(playersResult.data??[]) as any}/></div>}
    {can('points.recalculate')&&<PointsRecalculator/>}
    <section id="site">
      {can('site.maintenance')&&<MaintenanceToggle enabled={maintenance}/>}
      {can('site.reset')&&<SiteResetButton/>}
      {can('announcements.manage')&&<AnnouncementForm/>}
    </section>
    {can('snapshots.create')&&<SnapshotButton/>}
    {can('levels.place')&&<PendingPlacementQueue levels={(queueResult.data??[]) as any[]} canAuto={can('levels.aredl')}/>}
    {!!placedResult.data?.length&&<PlacedLevelManager levels={placedResult.data as any} permissions={profile.permissions} owner={owner}/>}
    {can('reports.resolve')&&<ReportManager reports={reportsResult.data??[] as any}/>}
    {owner&&<section className="admin-section" id="activity"><h2>Moderator Activity</h2><div className="card">
      {(activityResult.data??[]).map((x:any)=><p key={`${x.created_at}-${x.action}`}><b>{x.profiles?.username??'System'}</b> {x.action} — {x.detail||x.target_type}<br/><span className="muted">{new Date(x.created_at).toLocaleString()}</span></p>)}
    </div></section>}
  </main>;
}

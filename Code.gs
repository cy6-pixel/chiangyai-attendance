/**
 * Chiangyai Personnel Attendance API
 * ตั้งค่า Script Properties: SPREADSHEET_ID, GITHUB_OWNER, GITHUB_REPO,
 * GITHUB_TOKEN, (optional) GITHUB_BRANCH, GITHUB_FILE_PATH
 */
const STATUSES = ["มาปกติ","ลาป่วย","ลากิจ","เข้าสาย","ไปราชการ","ไม่ทราบสาเหตุ"];
function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents || "{}");
    let result = {};
    if (req.action === "login") {
      const username = prop("ADMIN_USERNAME");
      const password = prop("ADMIN_PASSWORD");
      if (req.username !== username || req.password !== password) throw new Error("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
      const token = Utilities.getUuid() + Utilities.getUuid();
      CacheService.getScriptCache().put("admin:" + token, "1", 21600);
      return json({ok:true, token});
    }
    if (req.action === "logout") {
      if (req.token) CacheService.getScriptCache().remove("admin:" + req.token);
      return json({ok:true});
    }
    if (!req.token || CacheService.getScriptCache().get("admin:" + req.token) !== "1") throw new Error("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
    const db = loadDb();
    switch (req.action) {
      case "getAll": result = {people:db.people, records:db.records}; break;
      case "savePerson":
        if (!req.person || !req.person.id || !req.person.name) throw new Error("กรุณาระบุชื่อบุคลากร");
        db.people = db.people.filter(p => p.id !== req.person.id).concat([req.person]);
        persist(db); result = {person:req.person}; break;
      case "deletePerson":
        db.people = db.people.filter(p => p.id !== req.id);
        Object.keys(db.records).forEach(d => { delete db.records[d][req.id]; });
        persist(db); result = {deleted:true}; break;
      case "saveAttendance":
        if (!req.date || !req.attendance) throw new Error("ข้อมูลวันที่หรือสถานะไม่ครบ");
        db.records[req.date] = req.attendance;
        persist(db); appendSheet(req.date, req.attendance, db.people);
        result = {saved:true}; break;
      case "getReports": result = {reports:buildReports(db)}; break;
      default: throw new Error("ไม่รู้จักคำสั่ง");
    }
    return json({ok:true,...result});
  } catch(err) { return json({ok:false,error:err.message}); }
}
function json(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}
function loadDb(){
  const owner=prop("GITHUB_OWNER"), repo=prop("GITHUB_REPO"), path=prop("GITHUB_FILE_PATH","data/attendance.json");
  const branch=prop("GITHUB_BRANCH","main"), token=prop("GITHUB_TOKEN");
  const url=`https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
  const r=UrlFetchApp.fetch(url,{headers:{"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json"},muteHttpExceptions:true});
  if(r.getResponseCode()===404)return {people:[],records:{}};
  if(r.getResponseCode()>=300)throw new Error("อ่านข้อมูลจาก GitHub ไม่สำเร็จ: "+r.getContentText());
  const obj=JSON.parse(r.getContentText());
  return JSON.parse(Utilities.newBlob(Utilities.base64Decode(obj.content.replace(/\n/g,""))).getDataAsString("UTF-8"));
}
function persist(db){
  const owner=prop("GITHUB_OWNER"), repo=prop("GITHUB_REPO"), path=prop("GITHUB_FILE_PATH","data/attendance.json");
  const branch=prop("GITHUB_BRANCH","main"), token=prop("GITHUB_TOKEN");
  const url=`https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const headers={"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json"};
  const get=UrlFetchApp.fetch(url+"?ref="+branch,{headers,muteHttpExceptions:true});
  let sha=null;if(get.getResponseCode()===200)sha=JSON.parse(get.getContentText()).sha;
  else if(get.getResponseCode()!==404)throw new Error("ตรวจสอบไฟล์ GitHub ไม่สำเร็จ");
  const content=Utilities.base64Encode(Utilities.newBlob(JSON.stringify(db,null,2)).getBytes());
  const payload={message:"Update attendance data",content,branch};if(sha)payload.sha=sha;
  const put=UrlFetchApp.fetch(url,{method:"put",headers,contentType:"application/json",payload:JSON.stringify(payload),muteHttpExceptions:true});
  if(put.getResponseCode()>=300)throw new Error("บันทึก GitHub ไม่สำเร็จ: "+put.getContentText());
}
function appendSheet(date, attendance, people){
  const id=prop("SPREADSHEET_ID");
  if(!id)return;
  const ss=SpreadsheetApp.openById(id);
  let sh=ss.getSheetByName("ประวัติเช็คชื่อ");
  if(!sh){sh=ss.insertSheet("ประวัติเช็คชื่อ");sh.appendRow(["วันที่","รหัสบุคลากร","ชื่อ-นามสกุล","ตำแหน่ง","กลุ่มงาน","สถานะ"]);}
  // ลบแถวเดิมของวันที่นี้ก่อน เพื่อป้องกันข้อมูลซ้ำเมื่อแก้ไขย้อนหลัง
  const values=sh.getDataRange().getValues();
  for(let i=values.length-1;i>=1;i--)if(String(values[i][0])===date)sh.deleteRow(i+1);
  const rows=people.map(p=>[date,p.id,p.name,p.role||"",p.dept||"",attendance[p.id]||"ไม่ทราบสาเหตุ"]);
  if(rows.length)sh.getRange(sh.getLastRow()+1,1,rows.length,6).setValues(rows);
}
function buildReports(db){
  return Object.keys(db.records).sort().reverse().map(date=>{
    const counts={};STATUSES.forEach(s=>counts[s]=0);
    Object.values(db.records[date]).forEach(s=>counts[s]=(counts[s]||0)+1);
    return {date,counts};
  });
}
function prop(k, fallback){const v=PropertiesService.getScriptProperties().getProperty(k);if(!v&&fallback===undefined)throw new Error("ยังไม่ได้ตั้งค่า "+k+" ใน Script Properties");return v||fallback;}

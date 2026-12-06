# ระบบเช็คชื่อบุคลากร โรงเรียนเชียรใหญ่

ต้นแบบ Web App: GitHub Pages (หน้าเว็บ) + Google Apps Script (API) + GitHub Contents API (ข้อมูลหลัก JSON) + Google Sheets (ประวัติสำหรับดู/วิเคราะห์)

## ไฟล์
- `index.html`, `style.css`, `app.js`: หน้าเว็บ
- `Code.gs`: API ฝั่ง Google Apps Script
- `data/attendance.json`: โครงสร้างเริ่มต้นของฐานข้อมูล

## ติดตั้ง
1. สร้าง GitHub repository ใหม่ และอัปโหลดไฟล์ทั้งหมด
2. ใน Google Drive สร้าง Google Sheet สำหรับประวัติ แล้วคัดลอก Spreadsheet ID จาก URL
3. ไปที่ `script.google.com` > New project แล้ววางเนื้อหา `Code.gs`
4. Project Settings > Script Properties เพิ่มค่า:
   - `ADMIN_USERNAME`: ชื่อผู้ใช้ผู้ดูแลระบบ\n   - `ADMIN_PASSWORD`: รหัสผ่านผู้ดูแลระบบที่คาดเดายาก (อย่างน้อย 12 ตัวอักษร)\n   - `SPREADSHEET_ID`: ID ของ Google Sheet
   - `GITHUB_OWNER`: ชื่อบัญชี/องค์กร GitHub
   - `GITHUB_REPO`: ชื่อ repository
   - `GITHUB_TOKEN`: Fine-grained Personal Access Token ที่ให้สิทธิ์ Contents: Read and write เฉพาะ repository นี้
   - `GITHUB_BRANCH`: `main` (หรือชื่อ branch ที่ใช้)
   - `GITHUB_FILE_PATH`: `data/attendance.json`
5. Deploy > New deployment > Web app; Execute as: Me; Who has access: Anyone (หรือจำกัดตามนโยบายโรงเรียน) แล้วคัดลอก Web app URL
6. นำ URL ไปแทน `PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` ใน `app.js`
7. เปิด GitHub repository > Settings > Pages > Deploy from a branch > `main` / root
8. เปิดเว็บไซต์ที่ GitHub Pages URL

## ข้อควรทราบก่อนใช้งานจริง
- ระบบนี้มีบัญชีผู้ดูแลระบบบัญชีเดียว โดยตั้ง `ADMIN_USERNAME` และ `ADMIN_PASSWORD` ใน Script Properties เท่านั้น ห้ามใส่รหัสผ่านหรือ GitHub Token ในไฟล์หน้าเว็บหรือ GitHub\n- เซสชันผู้ดูแลหมดอายุภายใน 6 ชั่วโมงหรือเมื่อออกจากระบบ
- หากเปิด Apps Script ให้ Anyone เข้าถึง API ได้ ผู้ที่ทราบ URL อาจเรียก API ได้ ควรเพิ่มการยืนยันตัวตนและการตรวจสิทธิ์ก่อนใช้งานจริง
- GitHub เป็นข้อมูลหลัก ส่วน Google Sheets เป็นสำเนาประวัติเมื่อบันทึกการเช็คชื่อ
- เมื่อแก้ไขข้อมูลย้อนหลัง ระบบจะเขียนทับแถวของวันนั้นในชีต (ตามวันที่) ไม่เพิ่มแถวซ้ำ
- ควรจำกัดสิทธิ์ repository และ Google Sheet ให้เฉพาะผู้รับผิดชอบ

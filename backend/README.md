# คำขอใบเสนอราคา For U Premium

หน้าไทยและอังกฤษที่ GitHub Pages ส่งข้อมูลไปที่ Worker foru-premium-quotes โดยตรง แยกจาก Worker สำหรับ /line และจากระบบแอดมิน บัญชีที่เข้าถึง D1 เท่านั้นจึงเปิดอ่านบันทึกได้ ไม่มี API อ่านข้อมูลสาธารณะ

## การทำงาน

- ตรวจข้อมูล ช่องดักสแปม ต้นทาง เบอร์หรือช่องทางติดต่อ และจำกัดความถี่ ตรวจรหัสกับ products.json ซึ่งสร้างจากแคตตาล็อกเมื่อ build หน้า Pages
- แปลงรูปตัวอย่าง JPG/PNG ไม่เกิน 4 MB ในเบราว์เซอร์เป็น JPEG ขนาดเล็ก เก็บเฉพาะภาพตัวอย่าง ติดต่อขอไฟล์ผลิตจริงแยกต่างหาก
- บันทึกข้อมูลและภาพใน D1 แถวเดียว คืนเลขอ้างอิงเมื่อบันทึกสำเร็จ หากการเชื่อมต่อหลุด สามารถส่งข้อมูลเดิมด้วย UUID เดิมได้
- ฝ่ายขายต้องกด Activate Form ในอีเมลของ FormSubmit สำหรับ forupremium.com หนึ่งครั้ง ก่อนเปิดส่งคำขอจริง Worker ทดสอบด้วยข้อความที่ไม่มีข้อมูลลูกค้าเมื่อมีงานรอ Cron ตรวจคิวทุก 5 นาที เมื่อผู้ให้บริการแจ้งว่ายังไม่ได้เปิดใช้งาน ระบบจะรอตรวจซ้ำ 24 ชั่วโมง หากบริการติดต่อไม่ได้จะรอ 1 ชั่วโมง
- เมื่อเปิดแล้ว ระบบพยายามส่งทันทีไปที่ sales@forupremium.com ผ่าน FormSubmit หากล้มเหลวจะลองซ้ำแบบเพิ่มระยะห่างสูงสุด 24 ชั่วโมง การตอบรับของ API ยังไม่ยืนยันการส่งถึงกล่องเข้า หากเครือข่ายขาดช่วงอาจได้รับข้อความซ้ำ ให้เทียบเลขอ้างอิง
- ทางเลือกเมื่อเปลี่ยนผู้ให้บริการ ตั้ง RESEND_API_KEY และ MAIL_FROM ที่ยืนยันแล้วใน Worker Secrets และปรับคำชี้แจงความเป็นส่วนตัวตามจริง ระวังอย่าเก็บความลับลง Git

## ตรวจระบบ

ใช้ Cloudflare D1 Console ตรงฐานข้อมูล foru-premium-quotes จำกัดสิทธิ์ให้ผู้ดูแลเท่านั้น หลีกเลี่ยงการนำข้อมูลผู้ติดต่อออกจากระบบ กำหนดระยะเก็บรักษาและการลบตามนโยบายบริษัท

```sql
SELECT active, status, datetime(check_after,'unixepoch') FROM mail_channel;
SELECT count(*) AS pending FROM quotes WHERE accepted_at IS NULL;
SELECT id, datetime(created,'unixepoch'), attempts, last_error FROM quotes
WHERE accepted_at IS NULL ORDER BY created;
```

เมื่อฝ่ายขายยืนยันแล้ว หากต้องการให้ตรวจใหม่ในรอบถัดไปขณะมีรายการค้าง ใช้คำสั่งนี้โดยไม่ต้องตั้งค่า active เอง

```sql
UPDATE mail_channel SET check_after=0 WHERE name='sales' AND active=0;
```

## Test และ Deploy จากราก repository

```sh
node --test backend/worker.test.mjs
wrangler d1 execute foru-premium-quotes --remote --config backend/wrangler.jsonc --file backend/schema.sql
wrangler deploy --config backend/wrangler.jsonc
```

Node 24 ใช้ SQLite ในหน่วยความจำและจำลองผู้ให้บริการอีเมลเมื่อทดสอบ ไม่มีการส่งอีเมลจริงจากชุดทดสอบนี้ การ push main ขึ้น GitHub เผยแพร่เฉพาะ public ผ่าน Pages ต้อง deploy Worker แยกเมื่อแก้ API หรือเปลี่ยนแคตตาล็อก

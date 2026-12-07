# Internet Speed Test

เว็บทดสอบความเร็วอินเทอร์เน็ตแบบ Static ใช้งานบน GitHub Pages ได้โดยไม่ต้องมี VPS หรือ Backend ของตัวเอง

## ฟีเจอร์
- Download / Upload ผ่าน Cloudflare Speed Test endpoint
- Ping และ Jitter จากการวัด request หลายครั้ง
- แสดง Public IP (ผ่าน ipify)
- บันทึกผลล่าสุดไว้ใน localStorage ของเบราว์เซอร์
- Responsive สำหรับมือถือและคอมพิวเตอร์
- ปุ่มหยุดการทดสอบ

## ติดตั้งบน GitHub Pages
1. สร้าง Repository ชื่อ `internet-speed-test`
2. อัปโหลดไฟล์ `index.html`, `style.css`, `app.js` และ `README.md` ไปไว้ที่ root ของ repository
3. เปิดแท็บ **Settings** ของ Repository
4. เลือก **Pages**
5. ในส่วน **Build and deployment** เลือก `Deploy from a branch`
6. เลือก Branch `main` และ Folder `/ (root)` แล้วกด Save
7. รอสักครู่ เว็บไซต์จะเผยแพร่ที่ `https://ชื่อผู้ใช้.github.io/internet-speed-test/`

## หมายเหตุสำคัญ
- GitHub Pages เป็น Static Hosting ไม่มี backend สำหรับ speed test
- การทดสอบใช้ Cloudflare Speed Test endpoint (`speed.cloudflare.com`) เป็นเซิร์ฟเวอร์ภายนอก และใช้ ipify สำหรับตรวจสอบ IP
- ความเร็วที่ได้ขึ้นอยู่กับเส้นทางเครือข่าย ระยะทางไปยังเซิร์ฟเวอร์ ภาระของเซิร์ฟเวอร์ อุปกรณ์ และเบราว์เซอร์ จึงอาจต่างจากผลของผู้ให้บริการอินเทอร์เน็ต
- การทดสอบใช้ข้อมูลอินเทอร์เน็ตจริง โดยโค้ดปัจจุบันดาวน์โหลดประมาณ 15 MB และอัปโหลดประมาณ 7 MB ต่อรอบ (ไม่รวม request เล็ก ๆ สำหรับ Ping) ควรระวังหากใช้แพ็กเกจอินเทอร์เน็ตแบบจำกัดปริมาณ
- ถ้า endpoint ภายนอกเปลี่ยนแปลงหรือมีการจำกัดการเรียกใช้งาน การทดสอบอาจล้มเหลวได้
- ค่า Ping ในเว็บนี้เป็นเวลา request-response ผ่าน HTTPS ไม่ใช่ ICMP ping แบบเครื่องมือเครือข่าย

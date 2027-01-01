import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {chromium,devices,expect,traceLocal} from '../../scripts/browser.mjs';
import {dateTimeInput,MIN} from '../../frontend/src/usage/ai-usage-core.js';

const host='http://127.0.0.1:4181';
const server=spawn(process.execPath,['scripts/serve.mjs','--host','127.0.0.1','--port','4181'],{stdio:['ignore','pipe','inherit']});
await once(server.stdout,'data');
const options=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
const browser=await chromium.launch(options).catch(error=>{server.kill();throw error});
const when=Date.parse('2026-11-23T03:00:00Z');
const labelAt=ms=>dateTimeInput(ms,'Asia/Ho_Chi_Minh');
const getButton=(page,name)=>page.getByRole('button',{name,exact:true});
const pane=(page,label)=>page.getByRole('navigation',{name:'Điều phối AI'}).getByRole('link',{name:label,exact:true});
async function setUsage(page,short=65,week=75) {
  await getButton(page,'Cập nhật usage').click();
  await page.getByLabel('% đã dùng',{exact:true}).nth(0).fill(String(100-short));
  await page.getByLabel('% đã dùng',{exact:true}).nth(1).fill(String(100-week));
  await page.getByLabel('Giờ reset theo Claude',{exact:true}).nth(0).fill(labelAt(when+45*MIN));
  await page.getByLabel('Giờ reset theo Claude',{exact:true}).nth(1).fill(labelAt(when+7*1440*MIN));
  await getButton(page,'Lưu').click();
}
async function withDownload(page,label){
  const [file]=await Promise.all([page.waitForEvent('download'),getButton(page,label).click()]);
  return fs.readFile(await file.path(),'utf8');
}
try{
  // Separate contexts, separate storage: the three devices run side by side.
  const runs=await Promise.allSettled([['desktop',{viewport:{width:1366,height:920}}],
    ['iPhone 13 emulation',devices['iPhone 13']],['320 px',{viewport:{width:320,height:720},isMobile:true,hasTouch:true}]].map(async([label,config])=>{
    const context=await browser.newContext({...config,acceptDownloads:true});
    await context.route('https://**/*',r=>r.abort());
    const page=await context.newPage(), errors=[], report=traceLocal(page,label);
    try{
    page.on('pageerror',error=>errors.push(error.message));
    await page.clock.setFixedTime(new Date(when));
    await page.goto(host+'/#/workspace');
    await page.getByRole('link',{name:'Mở AI Usage',exact:true}).click();
    await expect(page.getByRole('heading',{name:'AI Usage & Workflow Center'})).toBeVisible();
    await expect(page.getByText('Chưa có dữ liệu',{exact:true})).toHaveCount(2);
    await setUsage(page);
    await expect(page.getByText('65%',{exact:true})).toBeVisible();
    await pane(page,'Dự án').click();
    await getButton(page,'Theo dõi dự án').click();
    await page.getByLabel('Tên hồ sơ riêng').fill('AI Lab E2E');
    await page.getByLabel('Mục tiêu cuối').fill('Giữ dữ liệu cá nhân trên thiết bị');
    await getButton(page,'Lưu').click();
    await getButton(page,'Thêm mốc').click();
    await page.getByLabel('Tên mốc').fill('Kiểm thử');
    await getButton(page,'Lưu').click();
    await getButton(page,'Thêm task').click();
    await page.getByLabel('Tên task').fill('Kiểm tra replay');
    await page.getByRole('combobox',{name:'Trạng thái',exact:true}).selectOption('READY');
    await page.getByLabel('Tiêu chí nghiệm thu').fill('Chạy test hồi quy');
    await page.getByLabel('Dự kiến phút').fill('10');
    await page.getByLabel('Dự trù usage').fill('7');
    await page.getByLabel('Giờ nhắc kiểm tra').fill(labelAt(when+150*MIN));
    await getButton(page,'Lưu').click();
    await expect(page.getByRole('heading',{name:'Chi tiết task'})).toBeVisible();
    await getButton(page,'Tạo prompt').click();
    await expect(page.getByLabel('Nội dung prompt')).toHaveValue(/Chạy test hồi quy/);
    await page.locator('#modal').getByRole('button',{name:'Bắt đầu phiên',exact:true}).click();
    await page.locator('#modal').getByRole('button',{name:'Bắt đầu phiên',exact:true}).click();
    await expect(page.locator('[data-usage-clock]')).toHaveText('00:00:00');
    await page.clock.setFixedTime(new Date(when+9*MIN));
    await getButton(page,'Tạm dừng').click();
    await expect(page.locator('[data-usage-clock]')).toHaveText('00:09:00');
    await pane(page,'Tổng quan').click();
    await setUsage(page,58,68);
    await pane(page,'Lịch & phiên').click();
    await getButton(page,'Kết thúc & ghi kết quả').click();
    await page.getByLabel('Kết quả quan sát').fill('Đã chạy test');
    await page.getByRole('combobox',{name:'Kết quả test',exact:true}).selectOption('pass');
    await page.getByLabel('Ghi AI đã báo hoàn thành').check();
    await getButton(page,'Kết thúc phiên').click();
    await expect(page.getByText(/Ngắn 65% → 58%/)).toBeVisible();
    await pane(page,'Báo cáo').click();
    assert.match(await withDownload(page,'CSV phiên'),/short_observed_delta_pp/);
    assert.match(await withDownload(page,'Markdown'),/AI Lab E2E/);
    const backup=JSON.parse(await withDownload(page,'JSON Lab'));
    assert.equal(backup.data.aiUsage.sessions[0].activeMs,9*MIN);
    assert.equal(backup.data.aiUsage.tasks[0].status,'NEEDS_REVIEW');
    await pane(page,'Thông báo').click();
    if(label==='iPhone 13 emulation') await expect(page.getByText(/thêm Lab vào Màn hình chính/)).toBeVisible();
    await expect(page.getByText('Chưa xác nhận việc gửi trên thiết bị này.')).toBeVisible();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false);
    await page.clock.setFixedTime(new Date(when+46*MIN));
    await pane(page,'Tổng quan').click();
    await expect(page.getByText('Đã cũ · cần xác nhận',{exact:true})).toHaveCount(1);
    assert.deepEqual(errors,[]);
    if(label==='desktop'){
      await page.evaluate(async()=>{const reg=await navigator.serviceWorker.register('/usage-sw.js');if(!reg.active)await navigator.serviceWorker.ready});
      await context.setOffline(true);
      await page.reload();
      await expect(page.getByRole('heading',{name:'AI Usage & Workflow Center'})).toBeVisible();
      await expect(page.getByText('Đã cũ · cần xác nhận',{exact:true})).toHaveCount(1);
      await context.setOffline(false);
    }
    console.log(label+' · passed');
    await context.close();
    }catch(error){report();throw error;}
  }));
  const failed=runs.find(run=>run.status==='rejected');
  if(failed)throw failed.reason;
  const portable=await browser.newPage();
  await portable.route('https://**/*',r=>r.abort());
  await portable.goto(host+'/portable/index.html#/usage');
  await expect(portable.getByRole('heading',{name:'AI Usage & Workflow Center'})).toBeVisible();
  await pane(portable,'Thông báo').click();
  await expect(portable.getByText(/Bản đang mở chỉ hỗ trợ hộp thư/)).toBeVisible();
  console.log('Portable HTML · passed');
} finally {
  await browser.close();
  server.kill();
}

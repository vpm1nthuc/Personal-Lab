import {expect} from '../../scripts/browser.mjs';

const date = '2026-11-27T01:00:00.000Z';
const key = 'capcut:coverage:e2e';
const upload = {
  name:'capcut-lab-tasks.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify({schemaVersion:1,source:'capcut-engine',generatedAt:date,tasks:[
    {externalKey:key,title:'Rà số liệu CapCut E2E',detail:'Đối chiếu phạm vi',priority:'P1',acceptance:'Đủ căn cứ',
      dependencyKeys:[],updatedAt:date},
    {externalKey:'capcut:skip:e2e',title:'Việc bỏ qua E2E',detail:'Rà thử nghiệm',priority:'P2',acceptance:'Đủ cặp',
      dependencyKeys:[],updatedAt:date}
  ]}))
};

export async function testCapCutBridge(page) {
  const nav = page.getByRole('navigation',{name:'Điều hướng'});
  await nav.getByRole('link',{name:'AI Income',exact:true}).click();
  const link = page.getByRole('link',{name:'Mở engine CapCut'});
  await expect(link).toHaveAttribute('href','http://127.0.0.1:8765');
  await expect(link).toHaveAttribute('rel','noopener noreferrer');
  await page.getByRole('button',{name:'Địa chỉ engine'}).click();
  await page.getByLabel('Địa chỉ engine',{exact:true}).fill('https://capcut.home.example');
  await page.getByRole('dialog').getByRole('button',{name:'Lưu',exact:true}).click();
  await expect(link).toHaveAttribute('href','https://capcut.home.example');
  const openPreview = async () => {
    await page.getByRole('button',{name:'Nhập tác vụ CapCut',exact:true}).click();
    await page.getByLabel('Tệp tác vụ CapCut JSON').setInputFiles(upload);
    await page.getByRole('button',{name:'Xem trước',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Xem trước tác vụ CapCut'})).toBeVisible();
  };
  await openPreview();
  await page.getByLabel('Chọn nhập Việc bỏ qua E2E').uncheck();
  await page.getByRole('button',{name:'Nhập mục đã chọn'}).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('link',{name:'Workflow Center',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Rà số liệu CapCut E2E',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Việc bỏ qua E2E',exact:true})).toHaveCount(0);
  const getTasks = () => page.evaluate(() => JSON.parse(localStorage.getItem('personal-ai-lab-v3')).aiUsage.tasks);
  const first = (await getTasks()).find(task => task.capcutBridge?.key === key);
  expect(first.status).toBe('BACKLOG');
  await page.reload();
  await nav.getByRole('link',{name:'AI Income',exact:true}).click();
  await openPreview();
  await expect(page.getByText('Đã nhập bản này.',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Chọn nhập Rà số liệu CapCut E2E')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect((await getTasks()).filter(task => task.capcutBridge?.key === key).map(task => task.id)).toEqual([first.id]);
}

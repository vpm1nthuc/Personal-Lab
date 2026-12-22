// Drafts for messages to recruiters. Every function returns text; nothing here can send.
import {detectSkills, skillLabel} from './career-skills.js';
import {validEmail} from './career-text.js';

export const letterKinds = {
  apply_vi:'Email ứng tuyển (tiếng Việt)', apply_en:'Email ứng tuyển (tiếng Anh)', cover_en:'Cover letter (tiếng Anh)', zalo:'Tin nhắn Zalo hỏi JD', linkedin:'Tin nhắn LinkedIn',
  follow_vi:'Follow-up (tiếng Việt)', follow_en:'Follow-up (tiếng Anh)', confirm:'Xác nhận lịch phỏng vấn', thanks:'Cảm ơn sau phỏng vấn',
};
export const needsAttachment = kind => kind.startsWith('apply');
export const isEmail = kind => !['zalo','linkedin'].includes(kind);

/** @param {{kind:string, job:any, career:any, match?:any, cvName?:string, interview?:any}} input */
export function draftLetter({kind, job, career, match=null, cvName='', interview=null}) {
  const p = career.profile, me = p.personal, name = me.name, company = job.company||'[tên công ty]', title = job.title;
  const signVi = ['Trân trọng,',name,me.phone,me.email,me.github].filter(Boolean).join('\n'), signEn = ['Best regards,',name,me.phone,me.email,me.github].filter(Boolean).join('\n');
  const proven = (match?.skills||[]).filter(skill=>skill.status==='proven' && skill.weight>=.6).slice(0,4).map(skill=>skill.label), projects = (match?.projects||[]).filter(item=>item.allowed).slice(0,2);
  const months = p.experienceMonths, techOf = item => item.hits.slice(0,3).map(hit=>skillLabel(hit.skill)).join(', ');
  const projectVi = projects.map(item=>`- ${item.name}: dùng ${techOf(item)}. ${item.repo}`).join('\n'), projectEn = projects.map(item=>`- ${item.name}: built with ${techOf(item)}. ${item.repo}`).join('\n');
  const when = interview?.date ? [interview.time, interview.date.split('-').reverse().join('/')].filter(Boolean).join(' ngày ') : '[ngày giờ]';
  const introVi = `Em là ${name}${p.major?`, chuyên ngành ${p.major}`:''}${months?`, có ${months} tháng thực tập`:''}.`;
  const map = {
    apply_vi:['Ứng tuyển '+title+' – '+name, `Kính gửi Bộ phận Tuyển dụng ${company},\n\n${introVi} Em xin ứng tuyển vị trí ${title}.${proven.length?`\n\nVới yêu cầu trong tin tuyển dụng, em đã dùng ${proven.join(', ')} trong các dự án có mã nguồn công khai.`:''}${projectVi?`\n\n${projectVi}`:''}\n\nEm đính kèm CV để anh/chị xem xét và sẵn sàng trao đổi thêm.\n\n${signVi}`],
    apply_en:[`Application for ${title} – ${name}`, `Dear ${company} Hiring Team,\n\nI am applying for the ${title} position.${months?` I have ${months} months of internship experience.`:''}${proven.length?` My public projects use ${proven.join(', ')}, which your posting asks for.`:''}${projectEn?`\n\n${projectEn}`:''}\n\nMy CV is attached. I would be glad to discuss the role in more detail.\n\n${signEn}`],
    cover_en:[`Cover letter – ${title} – ${name}`, `Dear ${company} Hiring Team,\n\nI would like to join ${company} as ${title}.${months?` I have completed ${months} months of internship and keep building projects of my own.`:''}\n\n${projects.length?`The work most relevant to this role:\n${projectEn}`:'[Nêu dự án liên quan nhất]'}\n\n${proven.length?`These projects gave me hands-on practice with ${proven.join(', ')}. `:''}[Vì sao bạn chọn ${company}: thêm một câu của riêng bạn]\n\nThank you for your time.\n\n${signEn}`],
    zalo:['', `Chào anh/chị, em là ${name}. Em thấy ${company} đang tuyển ${title}. Anh/chị cho em xin JD chi tiết${job.salary?'':', mức lương'}${job.employmentType==='internship'&&job.allowance==='unknown'?' và mức trợ cấp thực tập':''} được không ạ? Em cảm ơn anh/chị.`],
    linkedin:['', `Hi, I'm ${name}. I saw the ${title} opening at ${company}${proven.length?` and have public projects using ${proven.slice(0,3).join(', ')}`:''}. Could you tell me whether the role is still open and who I should send my CV to? Thank you.`],
    follow_vi:[`Hỏi kết quả ứng tuyển ${title} – ${name}`, `Kính gửi anh/chị,\n\nEm là ${name}, đã ứng tuyển vị trí ${title}${job.appliedAt?` ngày ${job.appliedAt.split('-').reverse().join('/')}`:''}. Em vẫn rất quan tâm đến vị trí này và xin hỏi anh/chị về tiến độ xét duyệt hồ sơ. Em sẵn sàng bổ sung thông tin nếu cần.\n\n${signVi}`],
    follow_en:[`Following up: ${title} – ${name}`, `Dear ${company} Hiring Team,\n\nI applied for the ${title} position${job.appliedAt?` on ${job.appliedAt}`:''} and remain interested. Could you share an update on the timeline? I am happy to provide anything else you need.\n\n${signEn}`],
    confirm:[`Xác nhận lịch phỏng vấn ${title} – ${name}`, `Kính gửi anh/chị,\n\nEm xác nhận tham gia phỏng vấn vị trí ${title} lúc ${when}${interview?.place?` tại ${interview.place}`:''}. Nếu cần chuẩn bị thêm tài liệu, anh/chị cho em biết ạ.\n\n${signVi}`],
    thanks:[`Cảm ơn anh/chị về buổi phỏng vấn ${title}`, `Kính gửi anh/chị,\n\nEm cảm ơn anh/chị đã dành thời gian phỏng vấn em cho vị trí ${title}${interview?.date?` ngày ${interview.date.split('-').reverse().join('/')}`:''}. Buổi trao đổi giúp em hiểu rõ hơn về công việc tại ${company} và em mong có cơ hội được tham gia.\n\n${signVi}`],
  };
  const [subject,body] = map[kind] || map.apply_vi;
  return {kind, to:isEmail(kind)&&kind!=='cover_en'?validEmail(job.email):'', subject, body, attachment:needsAttachment(kind)?cvName:'', savedAt:''};
}

/** Facts that may appear in a letter because the post itself or the user's plans state them. */
export const letterContext = (job, interview=null) => [job.title,job.company,job.location,job.appliedAt,job.appliedAt?.split('-').reverse().join('/'),interview?.date?.split('-').reverse().join('/'),interview?.date,interview?.time,interview?.place].filter(Boolean).join('\n');

/** What still blocks opening the mail client. The user approves the exact recipient and text. */
export function approvalProblems(draft, approved) {
  const problems = [];
  if (isEmail(draft.kind)) {
    if (!validEmail(draft.to)) problems.push('Nhập email người nhận hợp lệ.');
    if (!draft.subject.trim()) problems.push('Nhập tiêu đề email.');
    if (needsAttachment(draft.kind) && !draft.attachment.trim()) problems.push('Chọn CV sẽ đính kèm.');
  }
  if (!draft.body.trim()) problems.push('Nội dung đang trống.');
  if (/\[[^\]\n]{3,}\]/.test(draft.subject+draft.body)) problems.push('Còn phần trong ngoặc vuông chưa điền.');
  if (!approved) problems.push('Xác nhận bạn đã kiểm tra người nhận và nội dung.');
  return problems;
}
/** Opens a compose window with the text filled in. The user still presses Send, and attaches the file. */
export function composeLinks(draft, approved) {
  if (approvalProblems(draft,approved).length || !isEmail(draft.kind)) return null;
  const query = pairs => pairs.map(([key,value])=>key+'='+encodeURIComponent(value)).join('&');
  return {gmail:'https://mail.google.com/mail/?'+query([['view','cm'],['fs','1'],['to',draft.to],['su',draft.subject],['body',draft.body]]),
    mailto:'mailto:'+encodeURIComponent(draft.to).replace('%40','@')+'?'+query([['subject',draft.subject],['body',draft.body]])};
}

const questionBank = {
  llm:'Bạn kiểm soát đầu ra sai hoặc bịa của LLM thế nào? Bạn đo chất lượng bằng gì?', rag:'Bạn chia đoạn, tạo embedding và đánh giá truy hồi ra sao?', agents:'Khi nào nên dùng agent thay vì pipeline cố định? Bạn giới hạn quyền của tool thế nào?',
  ml:'Bạn chia train/validation/test thế nào và tránh rò rỉ dữ liệu ra sao?', dl:'Mô hình overfit thì bạn xử lý theo thứ tự nào?', pytorch:'Trình bày một training loop trong PyTorch và vai trò của zero_grad.', cv:'Precision, recall và mAP khác nhau thế nào? Khi nào ưu tiên recall?', onnx:'Bạn xuất mô hình sang ONNX để làm gì và kiểm tra sai lệch ra sao?',
  python:'Generator khác list thế nào? Khi nào dùng async?', javascript:'Event loop hoạt động ra sao? Closure dùng vào việc gì?', typescript:'Khi nào dùng unknown thay cho any?', java:'HashMap hoạt động thế nào khi có va chạm?', csharp:'async/await trong C# chạy ra sao?', cpp:'RAII và smart pointer giải quyết vấn đề gì?', sql:'Index giúp truy vấn nhanh hơn thế nào? Khi nào nó làm chậm?',
  rest:'Bạn thiết kế mã lỗi, phân trang và idempotency cho một API thế nào?', fastapi:'Dependency injection trong FastAPI dùng để làm gì?', react:'Khi nào component render lại và bạn giảm render thừa ra sao?', nodejs:'Node.js xử lý tác vụ nặng CPU thế nào?', docker:'Bạn giảm kích thước Docker image bằng cách nào?', cicd:'Pipeline CI của bạn gồm bước nào và chặn lỗi ở đâu?',
  testing:'Bạn quyết định viết unit test hay E2E test dựa trên gì?', playwright:'Bạn xử lý test chập chờn (flaky) thế nào?', automation:'Workflow tự động lỗi giữa chừng thì bạn chạy lại an toàn ra sao?', git:'Bạn xử lý conflict và hoàn tác một commit đã push thế nào?', etl:'Bạn bảo đảm pipeline chạy lại không tạo dữ liệu trùng ra sao?',
};
export function interviewQuestions(match, job) {
  const known = [], learn = [];
  for (const skill of (match?.skills||[]).slice(0,12)) (skill.status==='proven'||skill.status==='known'?known:learn).push(skill);
  const own = (match?.projects||[]).slice(0,2);
  return [
    {title:'Dự án của bạn', items:own.flatMap(item=>[`${item.name}: phần nào bạn trực tiếp làm, quyết định kỹ thuật nào khó nhất?`,`${item.name}: nếu làm lại, bạn thay đổi điều gì?`])},
    {title:'Kỹ năng đã có trong hồ sơ', items:known.map(skill=>questionBank[skill.id]||`Bạn đã dùng ${skill.label} để giải quyết việc gì? Giới hạn của nó là gì?`).slice(0,6)},
    {title:'Khoảng trống cần chuẩn bị', items:learn.map(skill=>`${skill.label}: ${questionBank[skill.id]||'ôn khái niệm chính và nói rõ mức độ bạn đã tiếp xúc.'}`).slice(0,6)},
    {title:'Nên hỏi lại nhà tuyển dụng', items:[job.employmentType==='internship'&&job.allowance==='unknown'?'Mức trợ cấp thực tập là bao nhiêu và trả thế nào?':'', job.salary?'':'Khoảng lương cho vị trí này?', job.workMode==='unknown'?'Làm tại văn phòng, hybrid hay remote?':'', 'Ba tháng đầu đội ngũ kỳ vọng kết quả gì?', 'Ai hướng dẫn và code được review thế nào?'].filter(Boolean)},
  ].filter(group=>group.items.length);
}
export const mentions = text => [...detectSkills(text).keys()];

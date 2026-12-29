const t = (zh: string, en: string) => ({ 'zh-CN': zh, en })
type Text = ReturnType<typeof t>
type Frame = { tab: Text; title: Text; problem: Text; decision: Text; src: string; source: Text; mobile?: string }
export interface Product {
  id: string; index: string; shortTitle: Text; category: Text; role: Text; summary: Text
  steps: Frame[]
}
const demo = t('产品截图　演示数据', 'Product screen with sample data')
const design = t('界面设计稿', 'Interface design')
const web = t('Web 实机截图', 'Web screenshot')
export const projects: Product[] = [
  {
    id: 'onephoto', index: '01', shortTitle: t('OnePhoto 途见', 'OnePhoto'), category: t('AI 文旅助手','AI travel companion'),
    role: t('个人项目　独立设计与开发', 'Solo design and development'),
    summary: t('游客用照片识别古迹，沿途听讲解，回家后把手账做成四格漫画','Visitors identify landmarks, listen to stories and turn travel notes into comics.'),
    steps: [
      { tab:t('拍照识别','Identify'), title:t('先确认游客想看的建筑','Let visitors choose the landmark'),
        problem:t('实测中系统选中了前景的石狮，漏掉了游客想了解的山门','In testing, the automatic crop picked a stone lion in front of the gate the visitor wanted to identify.'),
        decision:t('默认识别整张照片，选错时可直接框选目标或按名称查找','Start with the full photo. Visitors can redraw the selection or search by name without retaking the shot.'),
        src:'/images/onephoto/product-roi.jpg', source:web },
      { tab:t('沿途讲解','Guide'), title:t('走到哪一站就听哪一段','Match the story to the stop'),
        problem:t('游客可能绕路或跳过一站，原定行程和眼前的景点会错位','People skip stops or take detours, so the planned route can fall out of sync.'),
        decision:t('行程标出当前站和下一站，游客能手动切换。讲解按史实、地方记载和传说区分来源','Highlight the current and next stops and allow manual selection. Stories distinguish documented history, local records and legends.'),
        src:'guide.png', mobile:'phone-guide.png', source:design },
      { tab:t('旅行手账','Journal'), title:t('保留游客自己的旅行细节','Keep the personal details'),
        problem:t('景点介绍里没有游客当天拍的照片和随手记下的感受','People visit the same tower but remember different moments.'),
        decision:t('游客从手账中挑选照片和笔记，设定地点与主角，再预览四格剧本','A journal entry keeps a photo, place and note together. Visitors select which moments to bring into the script.'),
        src:'book.png', mobile:'phone-book.png', source:design },
      { tab:t('四格漫画','Comic'), title:t('只重画不满意的那一格','Redraw a single panel'),
        problem:t('整页重新生成会改掉已经选好的画面，修改一处也得重新挑选','Regenerating the whole page risks losing panels the visitor already likes.'),
        decision:t('先预览四格剧本再绘制。Web 端支持单格重画，其余三格保持不变','Preview the script before drawing. On the web, regenerate one panel while keeping the other three.'),
        src:'editor.png', mobile:'phone-editor.png', source:design },
    ],
  },
  {
    id:'manufacturing', index:'02', shortTitle:t('SafeOnboard 安途','SafeOnboard'), category:t('制造业上岗审核与合规补训','Job readiness'),
    role:t('审核流程与评测','Review workflow and evaluation'),
    summary:t('装配工转岗做焊接时，哪些证件要补交，哪些内容要重新学？','Reviewers check job eligibility. Employees see missing evidence and training needs.'),
    steps:[
      { tab:t('对比档案','Profiles'), title:t('同样是转岗，缺项各不相同','Same transfer, different gaps'),
        problem:t('两位装配工都要转到焊接岗，一位缺少证书，另一位有证书但仍有知识薄弱项','Two assembly workers move to welding. One lacks a certificate. The other has one but still needs training.'),
        decision:t('参与梳理审核流程，按新岗位的证书要求和操作规程，分别列出补证和补训任务','Mapped the new role’s requirements into separate checks for documents and training.'),
        src:'agents-launch-1280.png',source:demo },
      { tab:t('上岗核验','Checks'), title:t('哪些要求还没有证据','Which checks lack evidence?'),
        problem:t('已有的培训记录未必涵盖新岗位的操作规程','Previous training may not cover the procedures for a new role.'),
        decision:t('岗位安全护照列出证书和规程要求，审核人可逐项查看需要复核的内容','The safety passport shows credentials and procedures for individual review.'),
        src:'elar-mainstory-passport-red.png',source:demo },
      { tab:t('材料复核','Review'), title:t('覆盖了知识点就够了吗','Is coverage enough?'),
        problem:t('参与焊接岗补训材料的机器预评测时，发现有些材料覆盖了知识点，却不适合目标岗位','Machine evaluation surfaced materials that covered the topic but did not fit the welding role.'),
        decision:t('分开记录内容覆盖和岗位匹配情况，审核人可以回查制度条款，再决定是否发布','Record coverage and job fit separately. Reviewers can check the source clauses before deciding on release.'),
        src:'elar-mainstory-vcqrp-paths.png',source:demo },
      { tab:t('补训内容','Training'), title:t('补训要落到具体任务','Turn gaps into training tasks'),
        problem:t('总分无法告诉员工应该从哪一项开始补习','A score alone does not tell an employee what to practise.'),
        decision:t('根据薄弱项安排补训，通过检索增强生成匹配相关制度条款，保留人工复核环节','Use weak areas to plan training and retrieve relevant rules with RAG. People make the final review.'),
        src:'report-1280.png',source:demo },
    ],
  },
  {
    id:'anti-fraud', index:'03', shortTitle:t('反诈助手','FraudGuard AI'), category:t('多模态反诈对话助手','Multimodal fraud detection'),
    role:t('团队项目　产品负责人','Team project · Product lead'),
    summary:t('在同一段对话里补充短信和录音，回看风险从哪一步开始变化','Add a message or recording to the same conversation and see when risk changes.'),
    steps:[
      { tab:t('登录体验','Sign in'), title:t('输入密码时，两个保镖闭眼','The guards look away'),
        problem:t('移动鼠标，它们会跟着看。点一下密码框，再试试显示密码','Move the pointer, select the password field, then reveal the sample password.'),
        decision:t('登录页用视线跟随和眨眼回应操作。密码可见时，即使光标离开输入框，它们也保持闭眼','The original sign-in page follows the pointer. Both guards keep their eyes closed while the password is visible.'),
        src:'fraud-login.png',source:t('原项目登录页','Original sign-in page') },
      { tab:t('连续对话','Chat'), title:t('从一句“我是客服”开始','A caller claims to be support'),
        problem:t('来电时还听不出对方的意图，随后发来的短信和转账要求才暴露风险','A later text and a request for money reveal what the initial call did not.'),
        decision:t('设计连续对话流程并完成小程序原型。用户可以在同一会话补充文字、截图和录音','Designed the conversation flow and built a mini app prototype that keeps text, screenshots and audio in context.'),
        src:'fraud-chat.png',mobile:'fraud-phone.png',source:t('网页截图与小程序还原图','Web screen and mini app reconstruction') },
      { tab:t('风险提醒','Warning'), title:t('先告诉用户该停下什么','Put the next action first'),
        problem:t('当对方催着转账时，用户很难逐字阅读分析报告','Someone pressured to pay has little time to read a report.'),
        decision:t('先显示风险等级，再给出依据和行动建议。长辈版把操作简化为暂停转账和联系家人','Show risk first, then evidence and actions. The simplified view focuses on pausing payment and contacting family.'),
        src:'fraud-warning.png',source:t('原项目预警弹窗　模拟案例','Original warning · sample case') },
      { tab:t('证据时间轴','Evidence'), title:t('审核人可以回查原话','Review the original message'),
        problem:t('一通来电和一条短信分开看，容易漏掉两者的关联','It is easy to miss the connection between a call and a text when reviewing them separately.'),
        decision:t('审核端原型按时间关联通话转写和短信截图，点击节点就能查看当时的内容和风险变化','The review prototype links transcripts and messages by time so reviewers can inspect each change.'),
        src:'fraud-review.png',source:t('原项目安全报告　模拟案例','Original report · sample case') },
    ],
  },
]
export const email = '17365926304@163.com'
export const target = t('AI 产品经理 / 产品经理', 'AI Product Manager / Product Manager')
export const school = t('河南工业大学　人工智能本科　2028 届', 'Henan University of Technology · BSc in AI · 2028')
export const roles = [
  { time:'2026.08 – 2026.12', company:t('百融智能','Bairong AI'), title:t('语音产品实习生','Voice Product Intern'), work:t('语音平台竞品分析、PRD 撰写与原型验证，设计并执行海外业务语音效果评测','Analysed voice platforms, wrote PRDs, validated prototypes and evaluated speech quality for international use cases') },
  { time:'2026.07', company:t('科大讯飞','iFLYTEK'), title:t('算法开发实习生','Algorithm development intern'), work:t('模型效果评测与并发压测，比较不同并发下的延迟和显存占用','Model evaluation and load testing across concurrency levels, tracking latency and GPU memory use') },
  { time:'2025.09 – 2025.12', company:t('讯飞聆智','iFLYTEK Lingzhi'), title:t('前端开发实习生','Frontend development intern'), work:t('使用 Vue 参与新闻模块和数据可视化开发，负责接口联调','News features, data visualization and API integration') },
]
export const awards = [
  t('第十五届中国软件杯　国家级三等奖','15th China Software Cup · National third prize'),
  t('河南省人工智能创新大赛　一等奖','Henan AI Innovation Competition · First prize'),
  t('讯飞杯　校级二等奖','iFLYTEK Cup · University second prize'),
  t('挑战杯中国大学生创业计划竞赛　省级三等奖','Challenge Cup entrepreneurship competition · Provincial third prize'),
]

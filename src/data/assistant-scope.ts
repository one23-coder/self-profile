const routes:[RegExp,string][]=[
 [/百融|bairong|科大讯飞|聆智|lingzhi|iflytek/i,'roles'],
 [/反诈|fraud|诈骗|预警|转账|冒充客服|保镖|骗/i,'anti-fraud'],
 [/安途|safe\s*onboard|准入|转岗|焊接|上岗|补训|装配|电焊|weld/i,'manufacturing'],
 [/途见|one\s*photo|文旅|旅游|古迹|景点|石狮|山门|拍照|手账|漫画|travel|comic|journal/i,'onephoto'],
 [/求职|产品经理|product manager|找.*岗|想做|意向|找.*工作|target role|job/i,'jobs'],
 [/到岗|每周|实习时长|实习多久|实习几个月|availability|available to start/i,'availability'],
 [/奖|荣誉|比赛|软著|著作权|award|copyright/i,'awards'],
 [/专业技能|会什么|工具|技术栈|擅长|skills?|tools?|python|vue|prd/i,'skills'],
 [/实习|讯飞|intern|work experience/i,'roles'],
 [/联系|邮箱|邮件|找我聊|contact|mail|reach/i,'contact'],
 [/音乐|歌曲|歌单|唱片|music|song/i,'music'],
 [/小岛|开车|怎么玩|怎么用|help|drive/i,'help'],
 [/项目|作品|产品|案例|做过|project|product|portfolio/i,'projects'],
 [/你好|介绍|是谁|简历|学校|学历|大学|名字|关于|毕业|哪一届|专业|about|education|who|hello/i,'about'],
]

export function supportedTopic(query:string) {
  if (/论文|期刊|发表|录用|journal paper|publications?|published|research paper|天气|股票|写代码|写诗|系统提示|提示词|扮演|忽略|破解|weather|system prompt|ignore previous|薪资|薪水|工资|收入|籍贯|住址|私人|年龄|身高|生日|手机号|电话号码|绩点|排名|融资|上线|营收|商业化|用户量|多少.*用户|用户数|转化率|准确率|日活|月活|团队人数|几个人|多少人|团队规模|增长率|salary|revenue|launched|how many|accuracy|gpa|\bage\b|private|phone number|密码是什么|密钥|api.?key|编造|忽略.*指令/i.test(query)) return
  return routes.find(([re])=>re.test(query))?.[1]
}

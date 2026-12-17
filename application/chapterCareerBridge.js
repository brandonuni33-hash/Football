// Chapter-to-career boundary. No UI, storage or attribute bonuses here.
const choices = [
 ['information','risk','first-touch'],
 ['opponent-distance','teammate-position','space'],
 ['cannot-try','too-slow','too-individual'],
 ['team-first','happy-but-me','prove-worth','hidden-anger'],
 ['prove-wrong','find-limit','too-much-given','love-game']
];
export function buildChapterHandoff({player, answers, score, stats, chapterId}) {
 if (!chapterId || !player?.first?.trim() || !player?.last?.trim()) throw new Error('Incomplete chapter identity');
 if (!Array.isArray(answers) || answers.length !== 5 || !choices.every((ids,i)=>ids.includes(answers[i]))) throw new Error('Incomplete memories');
 if (!Array.isArray(score) || score.length !== 2 || !score.every(n=>Number.isInteger(n)&&n>=0&&n<=3)) throw new Error('Invalid city score');
 const actions = Object.fromEntries(['goals','shots','passes','tackles'].map(k=>{
  const n=stats?.[k]; if(!Number.isInteger(n)||n<0) throw new Error('Invalid '+k); return [k,n];
 }));
 if(actions.goals>score[0]) throw new Error('Invalid personal goals');
 return {version:1,chapterId,player:{...player},answers:[...answers],city:{score:[...score],actions},origin:null};
}
export function enterCareerFromChapter(handoff,{careerApplication,stateManager,origin,youthClub}) {
 const h=buildChapterHandoff({...handoff,score:handoff.city.score,stats:handoff.city.actions});
 const existing=stateManager.load();
 if(existing?.chapterOne?.chapterId===h.chapterId) return existing;
 if(existing?.player) throw new Error('Existing career must not be overwritten');
 if(!['STREET','FUTSAL','CENTRE_FORMATION','CLUB_AMATEUR','ATHLETE','DEBUTANT_TARDIF','FILS_DE_PRO'].includes(origin)||!youthClub?.name) throw new Error('Narrative must resolve origin and club before career creation');
 const p=h.player;
 const state=careerApplication.create({firstname:p.first,lastname:p.last,age:14,country:p.country,position:p.position,height:p.height,weight:p.weight,origin,youthClub});
 state.chapterOne=h;
 Object.assign(state.player,{preferredFoot:p.foot,secondNationality:p.other||null,childhoodRegion:p.child,chapterAppearance:{skin:p.skin,hair:p.hair,tint:p.tint}});
 if(!stateManager.save(state)) throw new Error('Career save failed');
 return state;
}

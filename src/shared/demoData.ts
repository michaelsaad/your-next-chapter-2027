import type { QuestionId, SetId } from './questions'

/** DEMO DATA: invented people, stored with is_demo = 1 and a "(تجريبي)" label. Never use real members here. */
export interface DemoProfile {
  name: string
  gender: 'm' | 'f'
  set: SetId
  answers: Record<QuestionId, string>
}

export const DEMO_LABEL = '(تجريبي)'

const p = (name: string, gender: 'm' | 'f', set: SetId, q1: string, q2: string, q3: string, q4: string): DemoProfile => ({ name, gender, set, answers: { q1, q2, q3, q4 } })

export const DEMO_PROFILES: DemoProfile[] = [
  p('بيبو', 'm', 'A', 'واحد بيقول أنا تحت البيت وهو لسه بيستحمى. هقوله المرة الجاية انزل الأول وبعدين كلمني.', 'ممنوع التشغيل قبل القهوة. بشتغل أحسن في اللمة، وبعلّق لو حد قالي عايزك في موضوع.', 'أوضة فيها كرسي عليه هدوم بقاله شهر. أول حاجة هوضبها السهر، هنام قبل 12.', 'أصحى من غير منبه، أفطر في البلكونة، وألعب كورة بالليل. دلوقتي الكورة بتتلغي كل أسبوع.'),
  p('ميرو', 'f', 'B', 'واحدة في المترو قامت وقعدتني من غير ما أطلب. كان يوم صعب وكنت بعيط.', 'بيشحنني المشي لوحدي بالسماعات، وبيفصلني الدوشة. أنا على 20.', 'الرسم. لو بكرة جه هرسم الشارع بتاعنا.', 'بقيت أهدى. بدأ بإني برسم ربع ساعة كل يوم.'),
  p('لولا', 'f', 'C', 'اتعلمت أعمل بيتزا، وأول واحدة لزقت في سقف المطبخ. لسه هناك لحد النهارده.', 'الكروشيه. قعدت أعمل كوفية بقت بطانية.', 'بقول يا لهوي اتأخرت، وهبدلها يا جماعة أنا جيت بدري.', 'هغني في الفرح من غير ما حد يطلب، وهبدأ بالحمام.'),
  p('ساسو', 'm', 'B', 'الأسانسير عطل بيا أنا وواحد شايل بطيخة، أكلنا البطيخة وبقينا صحاب.', 'بيشحنني الأكل مع اللمة، وبيفصلني حد يقولي ممكن دقيقة.', 'الجيم. أنا مشترك بقالي سنة وبعدي من قدامه أسلم عليه.', 'دخلت الجيم من جوه. بدأ إني نسيت الجاكيت هناك.'),
  p('زيزو', 'm', 'C', 'كسبت أول سباق جري في حياتي، وأنا كنت بنهج من السلم.', 'لما بصلّح عجل. آخر مرة بدأت العصر ولقيتها بقت الفجر.', 'بقول لنفسي أنا كسلان. هبدّلها بـ كمّل كيلو كمان.', 'هجرب أعمل قناة عن تصليح العجل، وهبدأ بفيديو واحد من الموبايل.')
]

/**
 * Name as it appears on cards and the wall: no demo label, and no temporary number label
 * ("جيهان 2" → "جيهان") left over from imported photo file names until an organiser adds the full name.
 */
export const publicName = (name: string): string =>
  name
    .replace(DEMO_LABEL, '')
    .replace(/\s+[0-9٠-٩]+$/, '')
    .trim()

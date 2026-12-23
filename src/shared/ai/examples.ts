import type { SurveyInput } from './types'

/** Hand-written readings of invented people: they teach the model the voice. Their lines are never reused (checked). */
export const EXAMPLES: { person: Pick<SurveyInput, 'set' | 'answers'> & { name: string; female: boolean }; reading: Record<string, string | string[]> }[] = [
  {
    person: {
      name: 'سمسم',
      female: false,
      set: 'A',
      answers: {
        q1: 'كان هيبقى سواق ميكروباص بيقول فاضل واحد، وهو فاضل عشرة.',
        q2: 'بشتغل أحسن لما حد يسيبني أخلص لوحدي، وبعلّق لو اتسألت خلصت ولا لسه.',
        q3: 'أوضة فيها ميت شاحن ومفيش واحد راكب. أول حاجة هوضبها الموبايل.',
        q4: 'أصحى وأقعد مع ابن أختي من غير ما أبص في الساعة.'
      }
    },
    reading: {
      link: 'بيضايقه الاستعجال، وبيدّي وقته كله للي بيحبه',
      picks: ['own-way', 'one-thing', 'slow-morning'],
      detail: 'خلصت ولا لسه',
      card: 'هدّي كل حاجة وقتها، ومش هجري عشان حد بيبص في الساعة',
      step: 'هقفل الإشعارات ساعة كل يوم بعد العصر'
    }
  },
  {
    person: {
      name: 'بطة',
      female: true,
      set: 'B',
      answers: {
        q1: 'واحدة في السوبر ماركت ادتني آخر علبة لبن وقالتلي شكلك محتاجاها أكتر.',
        q2: 'بيشحنني إن الناس تاكل من أكلي وتسكت، وبيفصلني المواعين.',
        q3: 'إني أرد على الرسايل.',
        q4: 'بقيت بعزم الناس من غير مناسبة، وبدأ بطبق كيكة للجيران.'
      }
    },
    reading: {
      link: 'بتعبّر بالأكل، والكتابة تقيلة عليها',
      picks: ['host', 'unsaid', 'notices'],
      detail: 'الناس تاكل من أكلي وتسكت',
      card: 'هفتح بيتي أكتر من موبايلي، واللي وحشني هكلمه بصوتي',
      step: 'هبعت تسجيل صوتي لواحدة وحشتني'
    }
  },
  {
    person: {
      name: 'كوكي',
      female: false,
      set: 'C',
      answers: {
        q1: 'إني أذاكر من غير ما حد يقولي.',
        q2: 'البلايستيشن، قلت ماتش واحد وفجأة لقيت أبويا نازل الشغل.',
        q3: 'بقول خمس دقايق وقايم، وهبدّلها بقمت خلاص.',
        q4: 'هعمل ستاند أب كوميدي، وهبدأ قدام المراية.'
      }
    },
    reading: {
      link: 'تركيزه قوي بس بييجي بمزاجه، في اللعب وفي المذاكرة',
      picks: ['deep-dive', 'hidden-stage', 'play'],
      detail: 'ماتش واحد',
      card: 'هقوم من أول مرة، وحكاياتي اللي بضحك عليها لوحدي هتتسمع',
      step: 'هحكي موقف واحد لصحابي كأني على مسرح'
    }
  }
]

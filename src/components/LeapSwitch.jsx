import policies from '../data/policies.json'
import { FoldCard } from './controls.jsx'

const L = policies.leapSwitch
const List = ({ title, items }) => (
  <div>
    <h3 className="font-bold">{title}</h3>
    <ul className="mt-2 list-disc space-y-1.5 pl-5">{items.map((x) => <li key={x}>{x}</li>)}</ul>
  </div>
)

export default function LeapSwitch() {
  return (
    <FoldCard title="청년도약계좌가 있다면" sub="유지할지 갈아탈지 확인해 보세요. 먼저 해지하면 안 돼요.">
      <p className="mt-3 rounded-xl bg-[#fff3e6] p-4 leading-relaxed"><strong>먼저 해지하면 안 돼요.</strong> {L.availability}</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <List title="유지가 나을 수 있어요" items={L.keep} />
        <List title="갈아타기를 고민해 볼 만해요" items={L.switch} />
      </div>
      <h3 className="mt-6 font-bold">갈아타는 순서</h3>
      <ol className="mt-3 grid gap-4 md:grid-cols-4">
        {L.steps.map((s, i) => (
          <li key={s.title} className="border-t-2 border-brand pt-3"><p className="font-bold">{i + 1}. {s.title}</p><p className="mt-1 text-sub">{s.body}</p></li>
        ))}
      </ol>
      <div className="mt-6"><List title="꼭 알아두세요" items={L.cautions} /></div>
      <p className="mt-4 text-sm"><a className="link" href={L.sourceUrl} target="_blank" rel="noreferrer">금융위원회 갈아타기 안내</a> <span className="text-sub">{L.lastUpdated} 확인</span></p>
    </FoldCard>
  )
}

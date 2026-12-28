import { AreaChart, Area, Tooltip, XAxis, ResponsiveContainer } from "recharts";
import { use, t } from "./store";
export default function Chart() {
  const data = use()
    .d.records.slice(0, 20)
    .reverse()
    .map((r) => ({
      date: new Date(r.date).toLocaleDateString(),
      minutes: r.minutes,
    }));
  return (
    <div style={{ height: 136 }}>
      <ResponsiveContainer>
        <AreaChart data={data}>
          <XAxis dataKey="date" fontSize={10} minTickGap={24} />
          <Tooltip contentStyle={{ background: "var(--card)" }} />
          <Area
            name={t("Минуты", "Minutes")}
            dataKey="minutes"
            stroke="var(--mark)"
            fill="var(--mark)"
            fillOpacity={0.13}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

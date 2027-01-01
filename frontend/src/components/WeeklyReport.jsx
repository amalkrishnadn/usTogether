import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function WeeklyReport({ report, summary }) {
  return (
        <div className="space-y-6">
          {/* Collaborative Summary Metrics */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Completed This Week
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.weeklyTasksCompleted}
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.totalTasksCompleted} total completed
              </p>
            </div>

            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Pending & Overdue
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.pendingTasks}
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.overdueTasks} overdue right now
              </p>
            </div>

            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Goals Progress
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.goalsAverageProgress}%
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.completedGoals} of {summary.totalGoals} completed
              </p>
            </div>

            <div className="card-base p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Habit Completion Rate
              </p>
              <p className="mt-2 font-serif text-3xl text-ink">
                {summary.habitCompletionRate}%
              </p>
              <p className="mt-1 text-xs text-muted">
                {summary.weeklyHabitCheckIns} check-ins this week
              </p>
            </div>
          </section>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 7-day collaborative momentum */}
            <section className="card-base p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="font-serif text-xl text-ink">
                  Weekly Momentum Together
                </h3>
                <p className="text-xs text-muted">
                  Daily completed tasks and habit check-ins over the past 7 days
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report?.dailyTrend || []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E9E2D7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: '#6D675F', fontSize: 12 }}
                      axisLine={{ stroke: '#E9E2D7' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#6D675F', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E9E2D7',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="tasksCompleted"
                      name="Tasks Completed"
                      fill="#856A48"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="habitCheckIns"
                      name="Habit Check-ins"
                      fill="#995963"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Partner contributions (collaborative framing) */}
            <section className="card-base p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="font-serif text-xl text-ink">
                  Shared Contributions
                </h3>
                <p className="text-xs text-muted">
                  Tasks completed together across your workspace
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report?.tasksByMember || []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E9E2D7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#6D675F', fontSize: 12 }}
                      axisLine={{ stroke: '#E9E2D7' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#6D675F', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E9E2D7',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="completedThisWeek"
                      name="This Week"
                      fill="#856A48"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="completedTotal"
                      name="All Time"
                      fill="#995963"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Goals progress chart */}
          {(report?.goalBreakdown || []).length > 0 && (
            <section className="card-base p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="font-serif text-xl text-ink">
                  Goals Progress Snapshot
                </h3>
                <p className="text-xs text-muted">
                  Current completion percentages across your active and
                  completed goals
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.goalBreakdown}
                    layout="vertical"
                    margin={{ top: 5, right: 24, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E9E2D7"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fill: '#6D675F', fontSize: 12 }}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="title"
                      tickFormatter={title => title.length > 18 ? title.slice(0, 16) + '…' : title}
                      width={100}
                      tick={{ fill: '#34342F', fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E9E2D7',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="progress"
                      name="Progress (%)"
                      fill="#856A48"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
  );
}

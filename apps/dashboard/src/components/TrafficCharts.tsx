import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EngineMetricSummary } from '@aitrafficgravity/shared-types';
import type { DailyTrafficPoint } from '../data/model';

export function TrafficTrendChart({
  data,
  isDark,
}: {
  data: DailyTrafficPoint[];
  isDark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);

    const gridColor = isDark ? '#1e293b' : '#e2e8f0';
    const textColor = isDark ? '#94a3b8' : '#64748b';

    chart.setOption({
      animationDuration: 320,
      grid: { left: 48, right: 48, top: 52, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#0f172a' : '#ffffff',
        borderColor: gridColor,
        textStyle: { color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: textColor, fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.date),
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: textColor, fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Hits',
          nameGap: 10,
          nameTextStyle: { color: textColor, fontSize: 10, align: 'left' },
          splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: 11 },
        },
        {
          type: 'value',
          name: 'Referrals',
          nameGap: 10,
          nameTextStyle: { color: textColor, fontSize: 10, align: 'right' },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: 11 },
        },
      ],
      series: [
        {
          name: 'Verified Bots',
          type: 'bar',
          stack: 'crawls',
          barMaxWidth: 20,
          itemStyle: { color: '#2563eb', borderRadius: [0, 0, 0, 0] },
          data: data.map((d) => d.verifiedBots),
        },
        {
          name: 'Spoofed UA',
          type: 'bar',
          stack: 'crawls',
          barMaxWidth: 20,
          itemStyle: { color: '#dc2626', borderRadius: [3, 3, 0, 0] },
          data: data.map((d) => d.spoofedHits),
        },
        {
          name: 'Human AI Referrals',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.25,
          symbolSize: 5,
          lineStyle: { color: '#059669', width: 2 },
          itemStyle: { color: '#059669' },
          data: data.map((d) => d.humanReferrals),
        },
      ],
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [data, isDark]);

  return (
    <div
      ref={containerRef}
      data-testid="traffic-trend-chart"
      className="h-[290px] w-full"
      aria-label="Daily verified bot crawls, spoofed attempts, and human AI referrals chart"
    />
  );
}

export function OperatorBreakdownChart({
  engines,
  isDark,
}: {
  engines: EngineMetricSummary[];
  isDark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);

    const byOp = new Map<string, { verified: number; spoofed: number; referrals: number }>();
    for (const eng of engines) {
      const prev = byOp.get(eng.operator) ?? { verified: 0, spoofed: 0, referrals: 0 };
      prev.verified += eng.verifiedCrawls;
      prev.spoofed += eng.spoofedAttempts;
      prev.referrals += eng.humanReferrals;
      byOp.set(eng.operator, prev);
    }

    const sorted = Array.from(byOp.entries()).sort(
      (a, b) => b[1].verified + b[1].spoofed - (a[1].verified + a[1].spoofed),
    );
    const gridColor = isDark ? '#1e293b' : '#e2e8f0';
    const textColor = isDark ? '#94a3b8' : '#64748b';

    chart.setOption({
      animationDuration: 320,
      grid: { left: 86, right: 20, top: 38, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: isDark ? '#0f172a' : '#ffffff',
        borderColor: gridColor,
        textStyle: { color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: textColor, fontSize: 11 },
      },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: textColor, fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: sorted.map(([op]) => op),
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: isDark ? '#e2e8f0' : '#0f172a', fontSize: 11 },
      },
      series: [
        {
          name: 'Verified',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 18,
          itemStyle: { color: '#2563eb' },
          data: sorted.map(([, v]) => v.verified),
        },
        {
          name: 'Spoofed',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 18,
          itemStyle: { color: '#dc2626' },
          data: sorted.map(([, v]) => v.spoofed),
        },
        {
          name: 'Referrals',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 18,
          itemStyle: { color: '#059669' },
          data: sorted.map(([, v]) => v.referrals),
        },
      ],
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [engines, isDark]);

  return (
    <div
      ref={containerRef}
      data-testid="operator-breakdown-chart"
      className="h-[290px] w-full"
      aria-label="Operator breakdown stacked bar chart"
    />
  );
}

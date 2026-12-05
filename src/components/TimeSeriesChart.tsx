// Chart for the Time Series tab of Analyse / Clean. It receives the date column, value column and points.

import { useEffect, useRef, useState } from 'react'

interface Props {
  chartData: {
    date_col: string
    value_col: string
    freq: string
    dates: string[]
    values: number[]
  }
}

declare const Plotly: any

// Plotly was never loaded anywhere, so opening the Time Series tab threw "Plotly is not defined".
// Load it the first time a chart is shown, and only once.
const PLOTLY_URL = 'https://cdn.plot.ly/plotly-2.35.2.min.js'
let plotlyLoading: Promise<void> | null = null
function loadPlotly(): Promise<void> {
  if (typeof (window as any).Plotly !== 'undefined') return Promise.resolve()
  if (!plotlyLoading) {
    plotlyLoading = new Promise((resolve, reject) => {
      const el = document.createElement('script')
      el.src = PLOTLY_URL
      el.async = true
      el.onload = () => resolve()
      el.onerror = () => {
        plotlyLoading = null
        reject(new Error('Could not load the chart library'))
      }
      document.head.appendChild(el)
    })
  }
  return plotlyLoading
}

export default function TimeSeriesChart({ chartData }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!ref.current || !chartData) return
    let cancelled = false
    const node = ref.current

    const layout = {
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { color: '#64748b', size: 11, family: 'Inter' },
      margin: { t: 10, r: 10, b: 50, l: 60 },
      xaxis: {
        gridcolor: 'rgba(255,255,255,0.04)',
        linecolor: 'rgba(255,255,255,0.08)',
        tickfont: { color: '#64748b', size: 10 },
        showgrid: true,
      },
      yaxis: {
        gridcolor: 'rgba(255,255,255,0.04)',
        linecolor: 'rgba(255,255,255,0.08)',
        tickfont: { color: '#64748b', size: 10 },
        title: { text: chartData.value_col, font: { color: '#94a3b8', size: 11 } },
        showgrid: true,
      },
      showlegend: false,
      hovermode: 'x unified',
    }

    const trace = {
      x: chartData.dates,
      y: chartData.values,
      type: 'scatter',
      mode: 'lines',
      line: { color: '#7c3aed', width: 2, shape: 'spline' },
      fill: 'tozeroy',
      fillcolor: 'rgba(124,58,237,0.08)',
      name: chartData.value_col,
      hovertemplate: `<b>%{x}</b><br>${chartData.value_col}: %{y}<extra></extra>`,
    }

    loadPlotly()
      .then(() => {
        if (cancelled) return
        Plotly.newPlot(node, [trace], layout, { responsive: true, displayModeBar: false })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
      try {
        if (typeof (window as any).Plotly !== 'undefined') Plotly.purge(node)
      } catch {
        /* chart was never drawn */
      }
    }
  }, [chartData])

  if (failed)
    return (
      <p className="text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
        The chart could not load. Check your connection and reopen this tab.
      </p>
    )
  return <div ref={ref} style={{ width: '100%', height: '320px' }} />
}

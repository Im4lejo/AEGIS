import { useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import { moderationApi } from '../../../services/api'

export default function MisReportes({ auth, onNavigate }) {
  const [reports, setReports] = useState([])
  const [error, setError] = useState('')
  const [appealing, setAppealing] = useState(null)

  useEffect(() => {
    let active = true
    moderationApi.mine(auth?.token)
      .then(({ data }) => {
        if (active) setReports(Array.isArray(data) ? data : [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [auth?.token])

  return (
    <div className="page-layout">
      <Header auth={auth} onNavigate={onNavigate} title="AEGIS | Mis reportes" />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
      <main className="mis-reportes-page">
        <h1>Seguimiento de mis reportes</h1>
        <p>Puedes consultar reportes enviados y decisiones que te afectaron.</p>
        {error && <p role="alert">{error}</p>}
        {reports.length === 0
          ? <p>No has enviado reportes.</p>
          : reports.map((report) => (
              <article className="mis-reportes-card" key={report.id}>
                <div>
                  <strong>{report.motivo}</strong>
                  <span className="mis-reportes-status">{report.estado}</span>
                </div>
                <small>{report.relacion === 'afectado' ? 'Decisión sobre tu cuenta' : 'Reporte enviado por ti'}</small>
                {report.razon_resolucion && <p>{report.razon_resolucion}</p>}
                {report.puede_apelar && (
                  <div className="mis-reportes-appeal">
                    <textarea
                      aria-label={`Argumento de apelación para ${report.motivo}`}
                      minLength={20}
                      placeholder="Explica por qué solicitas una revisión (mínimo 20 caracteres)..."
                      value={appealing?.id === report.id ? appealing.argumento : ''}
                      onChange={(event) => setAppealing({ id: report.id, argumento: event.target.value })}
                    />
                    <button
                      type="button"
                      disabled={appealing?.id !== report.id || appealing.argumento.trim().length < 20}
                      onClick={async () => {
                        try {
                          await moderationApi.appeal(report.id, appealing.argumento.trim(), auth.token)
                          setAppealing(null)
                          setError('')
                          setReports((current) => current.map((item) =>
                            item.id === report.id ? { ...item, puede_apelar: false, estado: 'apelacion_pendiente' } : item,
                          ))
                        } catch (requestError) {
                          setError(requestError.message)
                        }
                      }}
                    >
                      Enviar apelación
                    </button>
                  </div>
                )}
              </article>
            ))}
      </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}

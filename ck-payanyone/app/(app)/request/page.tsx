import { AppHeader } from '@/components/app-header'
import { RequestForm } from '@/components/request/request-form'

export default function RequestPage() {
  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', background: '#F5F8FB' }}>
      <AppHeader title="Request Money" showBack />
      <RequestForm />
    </div>
  )
}

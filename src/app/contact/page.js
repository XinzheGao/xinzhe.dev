import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { ScrollArea } from '@/components/scroll-area'
import { getLocale } from '@/lib/locale-server'
import { metadata } from '@/lib/identity'
import ContactForm from './form'

const copy = {
  'zh-CN': {
    title: '与我联系', description: '高信哲的在线联系表单。',
    name: '昵称', email: '电子邮箱', body: '内容', send: '发送', sending: '正在发送…',
    note: '感谢您的联系。我将通过您提供的电子邮箱尽快回复。',
    invalid: '请检查昵称、电子邮箱和内容，不能只填写空格。', busy: '发送过于频繁，请稍后再试。',
    error: '暂时无法确认送达，内容已保留，请稍后重试。'
  },
  en: {
    title: 'Contact', description: 'Send a message to Xinzhe Gao.',
    name: 'Nickname', email: 'Email', body: 'Message', send: 'Send', sending: 'Sending…',
    note: 'Thank you for getting in touch. I’ll reply as soon as possible using the email address you provided.',
    invalid: 'Please check your nickname, email address and message.', busy: 'Too many requests. Please try again later.',
    error: 'Delivery couldn’t be confirmed. Your message is still here. Please try again later.'
  },
  ja: {
    title: 'お問い合わせ', description: '高信哲へのお問い合わせフォームです。',
    name: 'ニックネーム', email: 'メールアドレス', body: '内容', send: '送信', sending: '送信中…',
    note: 'お問い合わせありがとうございます。ご入力いただいたメールアドレス宛に、できるだけ早く返信いたします。',
    invalid: 'ニックネーム、メールアドレス、内容をご確認ください。', busy: 'しばらくしてからもう一度お試しください。',
    error: '送信を確認できませんでした。入力内容は残っています。時間をおいて再度お試しください。'
  }
}

export async function generateMetadata() {
  return metadata('/contact', copy[await getLocale()])
}

export default async function Contact() {
  const labels = copy[await getLocale()]
  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <FloatingHeader backHref="/" scrollTitle={labels.title} />
      <div className="content-wrapper">
        <div className="content">
          <PageTitle title={labels.title} />
          <ContactForm labels={labels} />
        </div>
      </div>
    </ScrollArea>
  )
}

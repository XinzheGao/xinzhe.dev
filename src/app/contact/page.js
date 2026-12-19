import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { ScrollArea } from '@/components/scroll-area'
import { getLocale } from '@/lib/locale-server'
import { metadata } from '@/lib/identity'
import ContactForm from './form'

const copy = {
  'zh-CN': {
    title: '给我写信', description: '想聊聊研究、项目或工作机会，或者只是打个招呼？欢迎给我写信。',
    name: '你的名字', hint: '怎么称呼你？', email: '电子邮箱', reply: '我会通过这个邮箱回复你',
    body: '想对我说的话', start: '从一句你好开始吧。', send: '发送私信', sending: '正在发送…',
    privacy: '姓名、邮箱和留言将保存在我的邮箱和私人 Notion 中，仅用于联系与回复，不会公开。',
    thanks: '来信已收到', note: '谢谢你给我写信。我会认真阅读，尽快回复。', again: '再写一封',
    invalid: '请检查姓名、邮箱和正文，不能只填写空格。', busy: '发送过于频繁，请稍后再试。',
    error: '暂时无法确认送达，内容已保留，请稍后重试。'
  },
  en: {
    title: 'Write to me', description: 'Have a research question, a project idea or a job opportunity? You’re also welcome to just say hello.',
    name: 'Your name', hint: 'What should I call you?', email: 'Email', reply: 'Where can I reply?',
    body: 'Message', start: 'Start with a hello.', send: 'Send message', sending: 'Sending…',
    privacy: 'I keep your name, email and message in my inbox and private Notion workspace for correspondence only. They won’t be published.',
    thanks: 'Message received', note: 'Thanks for writing. I’ll read your note and get back to you soon.', again: 'Write another message',
    invalid: 'Check your name, email and message. Please fill in every field.', busy: 'Too many requests. Please try again later.',
    error: 'Delivery couldn’t be confirmed. Your message is still here. Please try again later.'
  },
  ja: {
    title: '私に手紙を書く', description: '研究の話やプロジェクトのご相談、お仕事のお誘いなど、どうぞ気軽にご連絡ください。',
    name: 'お名前', hint: '何とお呼びすればいいですか？', email: 'メールアドレス', reply: 'こちらに返信します',
    body: 'メッセージ', start: 'ひとことでも、お気軽に。', send: '送信する', sending: '送信中…',
    privacy: 'お名前、メールアドレス、本文は私のメールボックスと非公開の Notion に保存し、ご連絡と返信にのみ使用します。公開はしません。',
    thanks: 'お手紙を受け取りました', note: 'ありがとうございます。じっくり読んで、できるだけ早くお返事します。', again: 'もう一通書く',
    invalid: 'お名前、メールアドレス、本文をご確認ください。', busy: 'しばらくしてからもう一度お試しください。',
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

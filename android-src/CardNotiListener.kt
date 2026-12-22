package com.joon.cardradar

import android.app.Notification
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

/**
 * 모든 앱의 알림 중 "카드 승인"으로 보이는 것만 골라 저장한다.
 * - 카드사 앱 푸시, 문자(삼성 메시지·구글 메시지), 카카오톡 알림톡 모두 해당
 * - 카톡·문자처럼 메시지가 쌓이는 알림(MessagingStyle, InboxStyle)은 메시지를 하나씩 꺼내 본다
 * - 같은 승인 문구는 한 번만 저장 (알림이 갱신돼 다시 와도 중복 기록 안 함)
 * - 원문은 기기 안(SharedPreferences)에만 저장하고, 해석은 웹앱(src/parser.js)이 한다
 */
class CardNotiListener : NotificationListenerService() {
    private val amountRe = Regex("[0-9][0-9,]*\\s*원")
    private val keywordRe = Regex("승인|결제|취소|사용")
    private val cardRe = Regex("카드|신한|삼성|현대|KB|국민|롯데|하나|우리|NH|농협|BC|비씨|IBK|기업|체크")

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName == packageName) return
        val ex = sbn.notification.extras ?: return
        val title = ex.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()

        // (본문, 시각) 후보들
        val found = mutableListOf<Pair<String, Long>>()
        val msgs = ex.getParcelableArray(Notification.EXTRA_MESSAGES)
        if (msgs != null && msgs.isNotEmpty()) {
            for (m in msgs) {
                val b = m as? Bundle ?: continue
                val t = b.getCharSequence("text")?.toString() ?: continue
                found += t to b.getLong("time", sbn.postTime)
            }
        }
        val lines = ex.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
        if (found.isEmpty() && lines != null) lines.forEach { found += it.toString() to sbn.postTime }
        if (found.isEmpty()) {
            val body = (ex.getCharSequence(Notification.EXTRA_BIG_TEXT)
                ?: ex.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
            if (body.isNotBlank()) found += body to sbn.postTime
        }

        for ((body, time) in found) {
            // 카톡 알림톡은 제목이 보낸 곳(예: 신한카드)이라 함께 붙여 판단
            val text = listOf(title, body).filter { it.isNotBlank() }.joinToString("\n")
            if (!amountRe.containsMatchIn(text) || !keywordRe.containsMatchIn(text) || !cardRe.containsMatchIn(text)) continue
            val item = JSONObject().put("pkg", sbn.packageName).put("ts", time).put("text", text)
            if (NotiStore.add(this, item)) CardNotiPlugin.instance?.emit(item)
        }
    }
}

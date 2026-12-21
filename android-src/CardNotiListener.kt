package com.joon.cardradar

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

/**
 * 모든 앱의 알림 중 "카드 승인"으로 보이는 것만 골라 저장한다.
 * - 카드사 앱 푸시, 삼성 메시지·구글 메시지의 카드 문자 알림 모두 해당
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
        val body = (ex.getCharSequence(Notification.EXTRA_BIG_TEXT)
            ?: ex.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
        val text = listOf(title, body).filter { it.isNotBlank() }.joinToString("\n")
        if (!amountRe.containsMatchIn(text) || !keywordRe.containsMatchIn(text) || !cardRe.containsMatchIn(text)) return

        val item = JSONObject()
            .put("pkg", sbn.packageName)
            .put("ts", sbn.postTime)
            .put("text", text)
        if (NotiStore.add(this, item)) CardNotiPlugin.instance?.emit(item)
    }
}

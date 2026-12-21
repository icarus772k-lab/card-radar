package com.joon.cardradar

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

/** 웹앱(src/bridge.js)에서 window.Capacitor.Plugins.CardNoti 로 호출 */
@CapacitorPlugin(name = "CardNoti")
class CardNotiPlugin : Plugin() {
    companion object { @Volatile var instance: CardNotiPlugin? = null }

    override fun load() { instance = this }

    @PluginMethod
    fun isEnabled(call: PluginCall) {
        val enabled = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
        call.resolve(JSObject().put("enabled", enabled))
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        val i = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(i)
        call.resolve()
    }

    @PluginMethod
    fun drain(call: PluginCall) {
        val arr = NotiStore.drain(context)
        call.resolve(JSObject().put("items", JSArray(arr.toString())))
    }

    fun emit(item: JSONObject) {
        // 실시간 전달. 큐에도 남아 있어 drain 시 중복될 수 있으나 웹앱이 id로 걸러낸다
        notifyListeners("notification", JSObject(item.toString()))
    }
}

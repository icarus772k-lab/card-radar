package com.joon.cardradar

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * 앱이 꺼져 있는 동안 받은 알림을 쌓아 두는 작은 큐 (최대 300건)
 * 승인 문구에는 금액·시각·누적액이 들어 있어 결제마다 다르므로, 같은 문구 = 같은 결제로 보고 한 번만 저장
 */
object NotiStore {
    private const val PREF = "card_noti"
    private const val KEY = "queue"
    private const val SEEN = "seen"

    private fun key(item: JSONObject) = item.optString("text").replace(Regex("\\s+"), "").hashCode().toString()

    @Synchronized
    fun add(ctx: Context, item: JSONObject): Boolean {
        val sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)
        val seen = JSONArray(sp.getString(SEEN, "[]"))
        val k = key(item)
        for (i in 0 until seen.length()) if (seen.getString(i) == k) return false

        val arr = JSONArray(sp.getString(KEY, "[]")).put(item)
        val q = JSONArray(); for (i in maxOf(0, arr.length() - 300) until arr.length()) q.put(arr.get(i))
        seen.put(k)
        val s = JSONArray(); for (i in maxOf(0, seen.length() - 1000) until seen.length()) s.put(seen.get(i))
        sp.edit().putString(KEY, q.toString()).putString(SEEN, s.toString()).apply()
        return true
    }

    @Synchronized
    fun drain(ctx: Context): JSONArray {
        val sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)
        val arr = JSONArray(sp.getString(KEY, "[]"))
        sp.edit().putString(KEY, "[]").apply()
        return arr
    }
}

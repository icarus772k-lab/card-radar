package com.joon.cardradar

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** 앱이 꺼져 있는 동안 받은 알림을 쌓아 두는 작은 큐 (최대 300건) */
object NotiStore {
    private const val PREF = "card_noti"
    private const val KEY = "queue"

    @Synchronized
    fun add(ctx: Context, item: JSONObject): Boolean {
        val sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)
        val arr = JSONArray(sp.getString(KEY, "[]"))
        val id = "${item.optString("pkg")}:${item.optLong("ts")}:${item.optString("text").length}"
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if ("${o.optString("pkg")}:${o.optLong("ts")}:${o.optString("text").length}" == id) return false
        }
        arr.put(item)
        val trimmed = JSONArray()
        val start = maxOf(0, arr.length() - 300)
        for (i in start until arr.length()) trimmed.put(arr.get(i))
        sp.edit().putString(KEY, trimmed.toString()).apply()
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

package com.srmlmobile.saveeditor

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.text.Editable
import android.text.InputFilter
import android.text.InputType
import android.text.TextWatcher
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.ImageView
import android.widget.FrameLayout
import android.view.Gravity

class SaveEditorActivity : Activity() {
    companion object {
        private const val PICK_SAVE = 1001
        private const val CREATE_SAVE = 1002
        private const val EMPTY_SLOT_ID = 0L
        private const val WATER_ID = 48L
        private const val MAGIC_WATER_ID = 113L
        private const val MAX_PLAYER_STAT = 999999L
    }

    private data class InventoryField(
        val id: Long,
        val idOffset: Int,
        val countOffset: Int,
        val count: Long
    )
    private data class ParsedSave(
        val archive: WorldArchive,
        val payload: ByteArray,
        val newbucksOffset: Int?,
        val keysOffset: Int?,
        val currentHealthOffset: Int?,
        val currentEnergyOffset: Int?,
        val zeeLevelOffset: Int?,
        val inventorySlots: List<InventoryField>,
        val waterSlot: InventoryField?,
        val sourceName: String
    )
    private data class SlotEditor(
        val idInput: EditText,
        val countInput: EditText,
        val nameLabel: TextView,
        val field: InventoryField,
        val iconView: ImageView,
        val badge: TextView,
        val refresh: () -> Unit
    )

    private var parsed: ParsedSave? = null
    private var newbucksInput: EditText? = null
    private var keysInput: EditText? = null
    private var currentHealthInput: EditText? = null
    private var currentEnergyInput: EditText? = null
    private var zeeLevelInput: EditText? = null
    private val slotEditors = mutableListOf<SlotEditor>()
    private var waterCountInput: EditText? = null
    private var waterTypeSpinner: Spinner? = null
    private var pendingArchive: ByteArray? = null
    private var sourceName = "save"
    private var remoteTargetPath: String? = null
    private var stageFile: java.io.File? = null
    private var saving = false
    private lateinit var page: LinearLayout
    private lateinit var status: TextView
    private val russian: Boolean get() = getSharedPreferences("srml_settings", MODE_PRIVATE).getBoolean("russian", false)
    private val darkTheme: Boolean get() = getSharedPreferences("srml_settings", MODE_PRIVATE).getBoolean("dark_theme", true)
    private fun tr(en: String, ru: String): String = if (russian) ru else en
    private fun inkColor() = if (darkTheme) Color.rgb(244,242,236) else Color.rgb(45,55,72)
    private fun mutedColor() = if (darkTheme) Color.rgb(177,187,198) else Color.rgb(107,123,141)
    private fun creamColor() = if (darkTheme) Color.rgb(17,20,25) else Color.rgb(245,240,232)
    private fun cardColor() = if (darkTheme) Color.rgb(34,39,46) else Color.rgb(255,253,247)
    private fun borderColor() = if (darkTheme) Color.rgb(65,73,83) else Color.rgb(224,216,204)
    private fun hudColor() = if (darkTheme) Color.rgb(43,49,58) else Color.rgb(230,233,242)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val stage = intent.getStringExtra("stage_path")
        remoteTargetPath = intent.getStringExtra("target_path")
        if (stage != null && remoteTargetPath != null) {
            try {
                stageFile = java.io.File(stage)
                sourceName = remoteTargetPath!!.substringAfterLast('/')
                parsed = parseArchive(stageFile!!.readBytes(), sourceName)
                showEditor()
            } catch (e: Exception) {
                remoteTargetPath = null
                stageFile?.delete()
                buildWelcome()
                status.text = "Не удалось открыть подготовленное сохранение: " + (e.message ?: "ошибка")
            }
        } else buildWelcome()
    }

    private fun buildBase(title: String) {
        val scroll = ScrollView(this)
        scroll.setFillViewport(true)
        scroll.background = MarshmallowBackground()
        window.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(creamColor()))
        window.statusBarColor = creamColor()
        window.decorView.systemUiVisibility = if (darkTheme) 0 else android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(22), dp(18), dp(34))
            background = android.graphics.drawable.ColorDrawable(Color.TRANSPARENT)
        }
        scroll.addView(page)
        setContentView(scroll)
        page.addView(TextView(this).apply {
            text = title
            textSize = 30f
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setTextColor(inkColor())
            setPadding(0, dp(3), 0, dp(7))
        })
        page.addView(TextView(this).apply {
            text = tr("World save management", "Управление сохранением мира")
            textSize = 14f
            setTextColor(mutedColor())
            setPadding(0, 0, 0, dp(18))
        })
        status = TextView(this).apply {
            textSize = 14f
            setTextColor(Color.WHITE)
            setPadding(dp(16), dp(14), dp(16), dp(14))
            background = rounded(Color.rgb(31, 41, 55), Color.TRANSPARENT, dp(24))
        }
        page.addView(status)
    }

    private fun buildWelcome() {
        buildBase(tr("Save editor", "Редактор сохранений"))
        status.text = tr("Return to the home screen, refresh your worlds and choose a save there. No manual file selection is needed.", "Открой главный экран, обнови список миров и выбери сохранение там. Файл вручную выбирать не требуется.")
        addButton(tr("Back to worlds", "Вернуться к списку миров")) { finish() }
        addHint(tr("Live files are always backed up before saving.", "Перед записью в игру всегда создаётся резервная копия."))
    }

    private fun openSavePicker() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
        startActivityForResult(intent, PICK_SAVE)
    }

    @Deprecated("Using document picker result for compatibility with the prototype")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK || data?.data == null) return
        val uri = data.data!!
        if (requestCode == PICK_SAVE) {
            try {
                sourceName = queryName(uri) ?: "save"
                remoteTargetPath = null
                val raw = contentResolver.openInputStream(uri)?.use { WorldArchive.readLimit(it, WorldArchive.LIMIT) }
                    ?: error("Не удалось прочитать выбранный файл")
                parsed = parseArchive(raw, sourceName)
                showEditor()
            } catch (e: Exception) {
                buildWelcome()
                status.text = "Не удалось открыть сохранение: ${e.message ?: "неизвестная ошибка"}"
            }
        } else if (requestCode == CREATE_SAVE) {
            try {
                val archive = pendingArchive ?: error("Нет подготовленного файла")
                contentResolver.openOutputStream(uri, "wt")?.use { it.write(archive) }
                    ?: error("Не удалось записать файл")
                val written = contentResolver.openInputStream(uri)?.use { WorldArchive.readLimit(it, WorldArchive.LIMIT) }
                if (written == null || !archive.contentEquals(written)) error("Не удалось проверить экспорт")
                buildWelcome()
                status.text = "Готово! Создана изменённая копия: ${queryName(uri) ?: sourceName}. Перенеси её в pt_saves, сохранив исходное имя."
                addButton("Выбрать другое сохранение") { openSavePicker() }
            } catch (e: Exception) {
                status.text = "Ошибка записи: ${e.message ?: "неизвестная ошибка"}"
            } finally {
                pendingArchive = null
            }
        }
    }

    private fun queryName(uri: Uri): String? {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (index >= 0) return cursor.getString(index)
            }
        }
        return null
    }

    private fun parseArchive(raw: ByteArray, name: String): ParsedSave {
        val archive = WorldArchive(raw, cacheDir)
        val payload = archive.payload()
        val player = archive.player()
        val slots = player.slots.map { pos ->
            InventoryField(readU32(payload, pos)!!, pos, pos + 4, readU32(payload, pos + 4)!!)
        }
        val water = slots.getOrNull(4)?.takeIf { it.id in setOf(EMPTY_SLOT_ID, WATER_ID, MAGIC_WATER_ID) }
        return ParsedSave(
            archive, payload, player.start + 12, player.start + 16,
            player.start, player.start + 4, player.zee.takeIf { it >= 0 },
            slots.take(4), water, name
        )
    }

    private fun showEditor() {
        val data = parsed ?: return
        newbucksInput = null
        keysInput = null
        currentHealthInput = null
        currentEnergyInput = null
        zeeLevelInput = null
        buildBase(tr("Save dashboard", "Панель сохранения"))
        addSection(tr("PLAYER HUD", "ПАРАМЕТРЫ ИГРОКА"))
        val hudGrid = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        page.addView(hudGrid)
        val rowA = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val rowB = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        hudGrid.addView(rowA)
        hudGrid.addView(rowB)
        fun hudCard(row: LinearLayout, label: String, iconName: String, offset: Int?, save: (EditText) -> Unit) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(9), dp(9), dp(9), dp(9))
                background = rounded(hudColor(), Color.rgb(179,157,219), dp(17))
            }
            val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            val icon = ImageView(this)
            val bitmap = GameAssets.icon(this, iconName)
            if (bitmap != null) icon.setImageBitmap(bitmap)
            else {
                icon.setBackground(rounded(hudColor(), borderColor(), dp(10)))
                icon.contentDescription = "?"
            }
            head.addView(icon, LinearLayout.LayoutParams(dp(25), dp(25)))
            head.addView(TextView(this).apply {
                text = label
                textSize = 11f
                typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                setTextColor(inkColor())
                setPadding(dp(5), 0, 0, 0)
            })
            card.addView(head)
            val current = offset?.let { readU32(data.payload, it) }
            if (current != null) {
                val input = EditText(this).apply {
                    setSingleLine(true)
                    typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                    inputType = InputType.TYPE_CLASS_NUMBER
                    filters = arrayOf(InputFilter.LengthFilter(10))
                    setText(current.toString())
                    textSize = 15f
                    setTextColor(inkColor())
                    setPadding(dp(8), dp(5), dp(8), dp(5))
                    background = rounded(cardColor(), borderColor(), dp(12))
                }
                card.addView(input, LinearLayout.LayoutParams(-1, dp(40)))
                save(input)
            } else card.addView(TextView(this).apply { text = "?"; setTextColor(Color.rgb(155,168,181)) })
            val params = LinearLayout.LayoutParams(0, -2, 1f)
            params.setMargins(dp(3), dp(3), dp(3), dp(6))
            row.addView(card, params)
        }
        hudCard(rowA, tr("Newbucks", "Ньюбаксы"), "Newbucks", data.newbucksOffset) { newbucksInput = it }
        hudCard(rowA, tr("Health", "Здоровье"), "Heart", data.currentHealthOffset) { currentHealthInput = it }
        hudCard(rowB, tr("Energy", "Энергия"), "Energy", data.currentEnergyOffset) { currentEnergyInput = it }
        hudCard(rowB, tr("Keys", "Ключи"), "Key", data.keysOffset) { keysInput = it }

        addSection(tr("7ZEE CLUB", "КЛУБ 7ZEE"))
        val zeeCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = rounded(hudColor(), Color.rgb(179,157,219), dp(18))
            alpha = if (data.zeeLevelOffset == null) 0.48f else 1f
        }
        zeeCard.addView(TextView(this).apply {
            text = tr("7Zee Club level", "Уровень клуба 7Zee")
            textSize = 13f
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setTextColor(inkColor())
        })
        if (data.zeeLevelOffset != null) {
            zeeLevelInput = EditText(this).apply {
                setSingleLine(true)
                typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                inputType = InputType.TYPE_CLASS_NUMBER
                filters = arrayOf(InputFilter.LengthFilter(2))
                setText((readU32(data.payload, data.zeeLevelOffset) ?: 0L).toString())
                textSize = 16f
                setTextColor(inkColor())
                setPadding(dp(10), dp(6), dp(10), dp(6))
                background = rounded(cardColor(), borderColor(), dp(12))
            }
            zeeCard.addView(zeeLevelInput, LinearLayout.LayoutParams(-1, dp(44)))
            zeeCard.addView(TextView(this).apply {
                text = tr("Allowed level: 0–28", "Допустимый уровень: 0–28")
                textSize = 11f
                setTextColor(mutedColor())
                setPadding(0, dp(5), 0, 0)
            })
        } else {
            zeeLevelInput = EditText(this).apply {
                setSingleLine(true)
                isEnabled = false
                setText("—")
                typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                textSize = 16f
                setTextColor(mutedColor())
                setPadding(dp(10), dp(6), dp(10), dp(6))
                background = rounded(cardColor(), borderColor(), dp(12))
                alpha = 0.45f
            }
            zeeCard.addView(zeeLevelInput, LinearLayout.LayoutParams(-1, dp(44)))
            zeeCard.addView(TextView(this).apply {
                text = tr(
                    "7Zee is not unlocked in this save. Level editing is unavailable.",
                    "В этом сохранении клуб 7Zee не разблокирован. Редактирование уровня недоступно."
                )
                textSize = 12f
                setTextColor(mutedColor())
                setPadding(0, dp(5), 0, 0)
            })
        }
        page.addView(zeeCard, LinearLayout.LayoutParams(-1, -2))

        val infiniteRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        fun infiniteCard(label: String, iconName: String, input: EditText?) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(10), dp(10), dp(10), dp(9))
                background = rounded(cardColor(), Color.rgb(232, 76, 138), dp(18))
            }
            val icon = ImageView(this)
            GameAssets.icon(this, iconName)?.let { icon.setImageBitmap(it) }
            card.addView(icon, LinearLayout.LayoutParams(dp(34), dp(34)))
            card.addView(TextView(this).apply {
                text = label
                textSize = 12f
                gravity = Gravity.CENTER
                typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                setTextColor(inkColor())
                setPadding(0, dp(4), 0, dp(7))
            })
            var enabled = (input?.text?.toString()?.toLongOrNull() ?: 0L) >= MAX_PLAYER_STAT
            var previousValue: Long? = null
            val toggle = Button(this).apply {
                isEnabled = input != null
                text = tr(if (enabled) "Disable" else "Enable", if (enabled) "выключить" else "включить")
                isAllCaps = false
                textSize = 12f
                typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                setTextColor(Color.WHITE)
                background = rounded(Color.rgb(255, 107, 157), Color.TRANSPARENT, dp(22))
                setPadding(dp(14), 0, dp(14), 0)
                setOnClickListener {
                    val field = input ?: return@setOnClickListener
                    if (!enabled) {
                        previousValue = field.text.toString().toLongOrNull() ?: 0L
                        field.setText(MAX_PLAYER_STAT.toString())
                        enabled = true
                    } else {
                        val restore = previousValue
                        if (restore == null) {
                            status.text = tr(
                                "This value was already at the infinite setting when the editor opened. Change it manually before disabling.",
                                "Значение уже было максимальным при открытии редактора. Чтобы отключить режим, сначала измени значение вручную."
                            )
                            return@setOnClickListener
                        }
                        field.setText(restore.toString())
                        enabled = false
                    }
                    text = tr(if (enabled) "Disable" else "Enable", if (enabled) "выключить" else "включить")
                }
            }
            card.addView(toggle, LinearLayout.LayoutParams(-1, dp(38)))
            val params = LinearLayout.LayoutParams(0, -2, 1f)
            params.setMargins(dp(3), dp(5), dp(3), dp(4))
            infiniteRow.addView(card, params)
        }
        infiniteCard(tr("Infinite health", "Бесконечное здоровье"), "Heart", currentHealthInput)
        infiniteCard(tr("Infinite energy", "Бесконечная энергия"), "Energy", currentEnergyInput)
        page.addView(infiniteRow)
        page.addView(TextView(this).apply {
            text = tr(
                "Health and energy boosts may be lost after being knocked out in the game.",
                "Бесконечное здоровье и энергия могут исчезнуть после нокаута в игре."
            )
            textSize = 11f
            typeface = GameAssets.typeface(this@SaveEditorActivity)
            setTextColor(mutedColor())
            setPadding(dp(2), dp(2), dp(2), dp(8))
        })

        addSection(tr("INVENTORY", "ИНВЕНТАРЬ"))
        addHint(tr("Four item slots and one dedicated water slot. Tap a tile to choose an item.", "Четыре слота предметов и отдельный слот воды. Нажми на плитку, чтобы выбрать предмет."))
        slotEditors.clear()
        val inventoryGrid = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        page.addView(inventoryGrid)
        data.inventorySlots.take(4).chunked(2).forEachIndexed { rowIndex, pair ->
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            pair.forEachIndexed { column, field ->
                val editor = addSlotEditor(rowIndex * 2 + column + 1, field, row)
                slotEditors.add(editor)
            }
            if (pair.size == 1) row.addView(android.view.View(this), LinearLayout.LayoutParams(0, dp(112), 1f))
            inventoryGrid.addView(row)
        }

        var refreshWaterTile: (() -> Unit)? = null
        addSection(tr("Slot 5 • water", "Слот 5 • вода"))
        val water = data.waterSlot
        if (water == null) {
            addHint(tr("The water slot is not available in this save.", "Слот воды недоступен в этом сохранении."))
        } else {
            addHint(tr("Available items: Water and Ancient Water.", "Допустимые предметы: вода и древняя вода."))
            val spinner = Spinner(this)
            val options = listOf("0 — Пусто", "48 — Вода", "113 — Древняя вода")
            spinner.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, options)
            spinner.setSelection(when (water.id) {
                WATER_ID -> 1
                MAGIC_WATER_ID -> 2
                else -> 0
            })
            val waterTile = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(14), dp(10), dp(14), dp(10))
                background = rounded(hudColor(), Color.rgb(179,157,219), dp(18))
            }
            val waterIcon = ImageView(this)
            val waterBitmap = when (water.id) {
                WATER_ID -> GameAssets.icon(this, "Water_icon")
                MAGIC_WATER_ID -> GameAssets.icon(this, "Ancient_Water")
                else -> null
            }
            if (waterBitmap != null) waterIcon.setImageBitmap(waterBitmap)
            else {
                waterIcon.setImageDrawable(null)
                waterIcon.setBackground(rounded(hudColor(), borderColor(), dp(12)))
            }
            val waterFrame = FrameLayout(this)
            waterFrame.addView(waterIcon, FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER))
            val waterPlaceholder = TextView(this).apply {
                text = "?"
                textSize = 26f
                gravity = Gravity.CENTER
                typeface = GameAssets.typeface(this@SaveEditorActivity, true)
                setTextColor(Color.rgb(49,73,110))
                visibility = if (waterBitmap == null) View.VISIBLE else View.GONE
            }
            waterFrame.addView(waterPlaceholder, FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER))
            val waterBadge = TextView(this).apply {
                text = water.count.toString()
                textSize = 10f
                gravity = Gravity.CENTER
                setTextColor(Color.WHITE)
                setPadding(dp(6), 0, dp(6), 0)
                background = rounded(Color.rgb(49,73,110), Color.TRANSPARENT, dp(20))
            }
            waterFrame.addView(waterBadge, FrameLayout.LayoutParams(-2, dp(20), Gravity.TOP or Gravity.END))
            waterTile.addView(waterFrame, LinearLayout.LayoutParams(dp(48), dp(48)))
            val waterText = TextView(this).apply {
                text = when (water.id) {
                    WATER_ID -> tr("Water", "Вода")
                    MAGIC_WATER_ID -> tr("Ancient Water", "Древняя вода")
                    else -> tr("Empty water slot", "Пустой слот воды")
                }
                textSize = 14f
                setTextColor(inkColor())
                typeface = GameAssets.typeface(this@SaveEditorActivity)
                setPadding(dp(12), 0, 0, 0)
            }
            refreshWaterTile = {
                val selectedId = when (spinner.selectedItemPosition) {
                    1 -> WATER_ID
                    2 -> MAGIC_WATER_ID
                    else -> EMPTY_SLOT_ID
                }
                val selectedWaterIcon = when (selectedId) {
                    WATER_ID -> GameAssets.icon(this@SaveEditorActivity, "Water_icon")
                    MAGIC_WATER_ID -> GameAssets.icon(this@SaveEditorActivity, "Ancient_Water")
                    else -> null
                }
                if (selectedWaterIcon != null) {
                    waterIcon.setImageBitmap(selectedWaterIcon)
                    waterPlaceholder.visibility = View.GONE
                } else {
                    waterIcon.setImageDrawable(null)
                    waterPlaceholder.visibility = View.VISIBLE
                }
                waterBadge.text = waterCountInput?.text?.toString() ?: "0"
                waterText.text = when (selectedId) {
                    WATER_ID -> tr("Water", "Вода")
                    MAGIC_WATER_ID -> tr("Ancient Water", "Древняя вода")
                    else -> tr("Empty water slot", "Пустой слот воды")
                }
            }
            val openWaterPicker = {
                ItemPickerDialog.show(this@SaveEditorActivity, water.id, water.count, true) { selectedId, selectedCount ->
                    spinner.setSelection(when (selectedId) { WATER_ID -> 1; MAGIC_WATER_ID -> 2; else -> 0 })
                    waterCountInput?.setText(selectedCount.toString())
                    refreshWaterTile?.invoke()
                }
            }
            waterTile.setOnClickListener { openWaterPicker() }
            waterTile.addView(waterText, LinearLayout.LayoutParams(0, -2, 1f))
            val choose = Button(this).apply {
                text = "⌄"
                isAllCaps = false
                setTextColor(Color.WHITE)
                background = rounded(Color.rgb(49,73,110), Color.TRANSPARENT, dp(24))
                setOnClickListener { openWaterPicker() }
            }
            waterTile.addView(choose, LinearLayout.LayoutParams(dp(44), dp(40)))
            page.addView(waterTile)
            spinner.visibility = android.view.View.GONE
            page.addView(spinner)
            waterTypeSpinner = spinner
            waterCountInput = addNumberField(tr("Water amount", "Количество воды"), water.count.toString()).apply { visibility = android.view.View.GONE }
            refreshWaterTile?.invoke()
        }

        val inventoryActions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        fun inventoryAction(label: String, action: () -> Unit): Button = Button(this).apply {
            text = label
            isAllCaps = false
            textSize = 12f
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setTextColor(Color.WHITE)
            background = rounded(Color.rgb(232, 76, 138), Color.TRANSPARENT, dp(24))
            setOnClickListener { action() }
        }
        val clearInventory = inventoryAction(tr("Clear inventory", "Очистить инвентарь")) {
            slotEditors.forEach { editor ->
                editor.idInput.setText(EMPTY_SLOT_ID.toString())
                editor.countInput.setText("0")
                editor.refresh()
            }
            if (water != null) {
                waterTypeSpinner?.setSelection(0)
                waterCountInput?.setText("0")
                refreshWaterTile?.invoke()
            }
        }
        val fillInventory = inventoryAction(tr("Fill all", "Заполнить всё")) {
            slotEditors.forEach { editor ->
                val id = editor.idInput.text.toString().toLongOrNull() ?: EMPTY_SLOT_ID
                if (id != EMPTY_SLOT_ID) {
                    editor.countInput.setText("999999")
                    editor.refresh()
                }
            }
            if (water != null && (waterTypeSpinner?.selectedItemPosition ?: 0) != 0) {
                waterCountInput?.setText("999999")
                refreshWaterTile?.invoke()
            }
        }
        val clearParams = LinearLayout.LayoutParams(0, dp(44), 1f)
        clearParams.setMargins(dp(3), dp(8), dp(3), dp(6))
        inventoryActions.addView(clearInventory, clearParams)
        val fillParams = LinearLayout.LayoutParams(0, dp(44), 1f)
        fillParams.setMargins(dp(3), dp(8), dp(3), dp(6))
        inventoryActions.addView(fillInventory, fillParams)
        page.addView(inventoryActions)

        addEditorActions()
        addHint(tr("The original save stays in pt_saves while you edit. A backup is created before every write.", "Исходное сохранение остаётся в pt_saves во время редактирования. Перед каждой записью создаётся проверенная резервная копия."))
    }

    private fun addSlotEditor(slotNumber: Int, field: InventoryField, parent: LinearLayout): SlotEditor {
        val idInput = EditText(this).apply { setText(field.id.toString()); visibility = android.view.View.GONE }
        val countInput = EditText(this).apply { setText(field.count.toString()); visibility = android.view.View.GONE }
        val nameLabel = TextView(this).apply {
            text = ItemCatalog.localizedName(field.id, russian)
            textSize = 11f
            gravity = Gravity.CENTER
            maxLines = 2
            setTextColor(inkColor())
            typeface = GameAssets.typeface(this@SaveEditorActivity)
        }
        val iconView = ImageView(this)
        val badge = TextView(this).apply {
            text = field.count.toString()
            textSize = 10f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setPadding(dp(6), 0, dp(6), 0)
            background = rounded(Color.rgb(49,73,110), Color.TRANSPARENT, dp(20))
        }
        val placeholder = TextView(this).apply {
            text = "?"
            textSize = 26f
            gravity = Gravity.CENTER
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setTextColor(Color.rgb(49,73,110))
            visibility = View.GONE
        }
        fun refreshTile() {
            val id = idInput.text.toString().toLongOrNull() ?: 0L
            val aliases = ItemCatalog.iconHints(id)
            val bitmap = GameAssets.icon(this, *aliases.toTypedArray())
            if (bitmap != null) {
                iconView.setImageBitmap(bitmap)
                iconView.background = rounded(cardColor(), Color.TRANSPARENT, dp(12))
                placeholder.visibility = View.GONE
            } else {
                iconView.setImageDrawable(null)
                iconView.background = rounded(hudColor(), borderColor(), dp(12))
                iconView.contentDescription = "?"
                placeholder.visibility = View.VISIBLE
            }
            badge.text = countInput.text.toString()
            nameLabel.text = if (id == 0L) "?" else ItemCatalog.localizedName(id, russian)
        }
        val tile = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(8), dp(8), dp(8), dp(8))
            background = rounded(hudColor(), borderColor(), dp(16))
        }
        val frame = FrameLayout(this)
        frame.addView(iconView, FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER))
        frame.addView(placeholder, FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER))
        frame.addView(badge, FrameLayout.LayoutParams(-2, dp(20), Gravity.TOP or Gravity.END))
        tile.addView(frame, LinearLayout.LayoutParams(-1, dp(54)))
        tile.addView(nameLabel, LinearLayout.LayoutParams(-1, dp(34)))
        val params = LinearLayout.LayoutParams(0, dp(108), 1f)
        params.setMargins(dp(4), dp(4), dp(4), dp(8))
        parent.addView(tile, params)
        fun openPicker() {
            ItemPickerDialog.show(
                activity = this@SaveEditorActivity,
                currentId = idInput.text.toString().toLongOrNull() ?: 0L,
                currentCount = countInput.text.toString().toLongOrNull() ?: 0L,
                onSelect = { selectedId: Long, selectedCount: Long ->
                    idInput.setText(selectedId.toString())
                    countInput.setText(selectedCount.toString())
                    refreshTile()
                }
            )
        }
        tile.setOnClickListener { openPicker() }
        refreshTile()
        return SlotEditor(idInput, countInput, nameLabel, field, iconView, badge, ::refreshTile)
    }

    private fun prepareOutput() {
        if (saving) return
        try {
            val data = parsed ?: error("Сначала выбери сохранение")
            val payload = data.payload.copyOf()

            val newbucksValue = newbucksInput?.text?.toString()?.let {
                parseUnsigned(it, "Ньюбаки")
            }
            val keysValue = keysInput?.text?.toString()?.let {
                parseUnsigned(it, "Количество ключей")
            }
            val healthValue = currentHealthInput?.text?.toString()?.let {
                parseUnsigned(it, "Текущее здоровье")
            }
            val energyValue = currentEnergyInput?.text?.toString()?.let {
                parseUnsigned(it, "Текущая энергия")
            }
            val zeeLevelValue = zeeLevelInput?.text?.toString()?.let {
                val value = it.trim().toLongOrNull() ?: error("Уровень 7Zee: введи целое число")
                if (value !in 0L..28L) error("Уровень 7Zee должен быть в диапазоне 0–28")
                value
            }
            if (newbucksValue != null && newbucksValue > 999999999L) error("Слишком много ньюбаксов")
            if (keysValue != null && keysValue > 999L) error("Слишком много ключей")
            if (healthValue != null && healthValue !in 1L..999999L) error("Проверь здоровье")
            if (energyValue != null && energyValue > 999999L) error("Проверь энергию")
            if (newbucksValue != null) {
                val offset = data.newbucksOffset ?: error("Поле Ньюбаксов не распознано")
                writeU32(payload, offset, newbucksValue)
                if (readU32(payload, offset) != newbucksValue) error("Проверка Ньюбаксов не пройдена")
            }

            if (keysValue != null) {
                val offset = data.keysOffset ?: error("Поле количества ключей не распознано")
                writeU32(payload, offset, keysValue)
                if (readU32(payload, offset) != keysValue) error("Проверка количества ключей не пройдена")
            }

            if (healthValue != null) {
                val offset = data.currentHealthOffset ?: error("Поле текущего здоровья не распознано")
                writeU32(payload, offset, healthValue)
                if (readU32(payload, offset) != healthValue) error("Проверка текущего здоровья не пройдена")
            }
            if (energyValue != null) {
                val offset = data.currentEnergyOffset ?: error("Поле текущей энергии не распознано")
                writeU32(payload, offset, energyValue)
                if (readU32(payload, offset) != energyValue) error("Проверка текущей энергии не пройдена")
            }
            if (zeeLevelValue != null) {
                val offset = data.zeeLevelOffset ?: error("В сохранении не найдена запись клуба 7Zee")
                writeU32(payload, offset, zeeLevelValue)
                if (readU32(payload, offset) != zeeLevelValue) error("Проверка уровня 7Zee не пройдена")
            }

            slotEditors.forEachIndexed { index, editor ->
                val id = parseUnsigned(editor.idInput.text.toString(), "ID слота ${index + 1}")
                if (id != editor.field.id && !ItemCatalog.isAllowedInRegularSlot(id)) {
                    error("Слот ${index + 1}: ID $id отсутствует в каталоге или запрещён. Для слотов 1–4 нельзя использовать 48, 113 и 16001.")
                }
                val count = parseUnsigned(editor.countInput.text.toString(), "Количество в слоте ${index + 1}")
                if ((id == 0L) != (count == 0L) || count > 999999L) error("Проверь количество в слоте")
                writeU32(payload, editor.field.idOffset, id)
                writeU32(payload, editor.field.countOffset, count)
                if (readU32(payload, editor.field.idOffset) != id ||
                    readU32(payload, editor.field.countOffset) != count) {
                    error("Проверка слота ${index + 1} не пройдена")
                }
            }

            val water = data.waterSlot
            if (water != null) {
                val selectedId = when (waterTypeSpinner?.selectedItemPosition ?: 0) {
                    1 -> WATER_ID
                    2 -> MAGIC_WATER_ID
                    else -> EMPTY_SLOT_ID
                }
                val count = parseUnsigned(waterCountInput?.text?.toString(), "Количество воды")
                if ((selectedId == 0L) != (count == 0L) || count > 999999L) error("Проверь количество воды")
                writeU32(payload, water.idOffset, selectedId)
                writeU32(payload, water.countOffset, count)
                if (readU32(payload, water.idOffset) != selectedId ||
                    readU32(payload, water.countOffset) != count) {
                    error("Проверка пятого слота не пройдена")
                }
            }

            val edited = data.archive.repackClassic(payload)
            val target = remoteTargetPath
            if (target != null) {
                if (edited.contentEquals(data.archive.bytes())) {
                    status.text = tr("No changes.", "Изменений нет.")
                    return
                }
                val next = parseArchive(edited, sourceName)
                saving = true
                window.addFlags(android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)
                Thread {
                    try {
                        val backup = ShizukuFileAccess.saveEdited(target, data.archive.bytes(), edited, this@SaveEditorActivity)
                        stageFile?.delete()
                        runOnUiThread {
                            parsed = next
                            saving = false
                            window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)
                            showEditor() // Rebind offsets if the old item had nested emotion records.
                            status.text = tr("Save updated. Backup: ", "Сохранено. Копия в Backup · ") + java.io.File(backup).name
                        }
                    } catch (e: Exception) {
                        runOnUiThread {
                            saving = false
                            window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)
                            status.text = tr("Save error: ", "Ошибка сохранения · ") + (e.message ?: "Проверь Shizuku")
                        }
                    }
                }.start()
            } else {
                pendingArchive = edited
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/octet-stream"
                    putExtra(Intent.EXTRA_TITLE, sourceName)
                }
                startActivityForResult(intent, CREATE_SAVE)
            }
        } catch (e: Exception) {
            status.text = "Изменения не сохранены: ${e.message ?: "проверь введённые значения"}"
        }
    }

    override fun onBackPressed() { cancelEditing() }

    private fun cancelEditing() {
        if (saving) return
        // The original file remains in pt_saves untouched until Save changes is pressed.
        stageFile?.delete()
        finish()
    }

    private fun addEditorActions() {
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val cancel = Button(this).apply {
            text = tr("Cancel editing", "Отменить редактирование")
            isAllCaps = false
            textSize = 12f
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setTextColor(Color.WHITE)
            background = rounded(Color.rgb(49, 73, 110), Color.TRANSPARENT, dp(24))
            setOnClickListener { cancelEditing() }
        }
        val save = Button(this).apply {
            text = tr("Save changes", "Сохранить изменения")
            isAllCaps = false
            textSize = 12f
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setTextColor(Color.WHITE)
            background = rounded(Color.rgb(232, 76, 138), Color.TRANSPARENT, dp(24))
            setOnClickListener { prepareOutput() }
        }
        val cancelParams = LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginEnd = dp(7) }
        actions.addView(cancel, cancelParams)
        actions.addView(save, LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginStart = dp(7) })
        val params = LinearLayout.LayoutParams(-1, dp(48)).apply { topMargin = dp(12) }
        page.addView(actions, params)
    }

    private fun parseUnsigned(text: String?, label: String): Long {
        val value = text?.trim()?.toLongOrNull() ?: error("$label: введи целое число")
        if (value < 0 || value > Int.MAX_VALUE) error("$label: допустимый диапазон 0–2147483647")
        return value
    }

    private fun readU32(data: ByteArray, offset: Int): Long? {
        if (offset < 0 || offset + 4 > data.size) return null
        return (data[offset].toLong() and 0xff) or
            ((data[offset + 1].toLong() and 0xff) shl 8) or
            ((data[offset + 2].toLong() and 0xff) shl 16) or
            ((data[offset + 3].toLong() and 0xff) shl 24)
    }

    private fun writeU32(data: ByteArray, offset: Int, value: Long) {
        if (offset < 0 || offset + 4 > data.size) error("Поле выходит за границы сохранения")
        for (i in 0..3) data[offset + i] = ((value ushr (8 * i)) and 0xff).toByte()
    }

    private fun addSection(text: String) {
        page.addView(TextView(this).apply {
            this.text = text
            textSize = 18f
            setTextColor(inkColor())
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            setPadding(0, dp(17), 0, dp(7))
        })
    }

    private fun addNumberField(label: String, value: String): EditText {
        val wrapper = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(4), 0, dp(8))
        }
        wrapper.addView(TextView(this).apply {
            text = label
            typeface = GameAssets.typeface(this@SaveEditorActivity)
            textSize = 13f
            setTextColor(mutedColor())
        })
        val input = EditText(this).apply {
            setSingleLine(true)
            typeface = GameAssets.typeface(this@SaveEditorActivity)
            inputType = InputType.TYPE_CLASS_NUMBER
            filters = arrayOf(InputFilter.LengthFilter(10))
            setText(value)
            textSize = 16f
            setTextColor(inkColor())
            setHintTextColor(mutedColor())
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = rounded(cardColor(), borderColor(), dp(14))
        }
        wrapper.addView(input, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)))
        page.addView(wrapper)
        return input
    }

    private fun addButton(text: String, action: () -> Unit) {
        val button = Button(this).apply {
            this.text = text
            isAllCaps = false
            textSize = 15f
            setTextColor(Color.WHITE)
            typeface = GameAssets.typeface(this@SaveEditorActivity, true)
            background = rounded(Color.rgb(49, 73, 110), Color.TRANSPARENT, dp(28))
            setOnClickListener { action() }
        }
        val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52))
        params.topMargin = dp(10)
        page.addView(button, params)
    }

    private fun addHint(text: String) {
        page.addView(TextView(this).apply {
            this.text = text
            textSize = 12f
            setTextColor(mutedColor())
            setPadding(0, dp(12), 0, dp(8))
        })
    }

    private fun rounded(fill: Int, stroke: Int, radius: Int): android.graphics.drawable.GradientDrawable {
        return android.graphics.drawable.GradientDrawable(
            android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(fill, darken(fill, 0.055f))
        ).apply {
            cornerRadius = radius.toFloat()
            if (stroke != Color.TRANSPARENT) setStroke(dp(1), stroke)
        }
    }
    private fun darken(color: Int, amount: Float): Int = Color.argb(
        Color.alpha(color),
        (Color.red(color) * (1f - amount)).toInt().coerceAtLeast(0),
        (Color.green(color) * (1f - amount)).toInt().coerceAtLeast(0),
        (Color.blue(color) * (1f - amount)).toInt().coerceAtLeast(0)
    )

    private inner class MarshmallowBackground : android.graphics.drawable.Drawable() {
        private val paint = android.graphics.Paint(3)
        override fun draw(canvas: android.graphics.Canvas) {
            val b = bounds
            val w = b.width().toFloat()
            val h = b.height().toFloat()
            paint.shader = android.graphics.LinearGradient(0f, 0f, w, h,
                creamColor(), if (darkTheme) Color.rgb(13,16,20) else Color.rgb(237,232,220), android.graphics.Shader.TileMode.CLAMP)
            canvas.drawRect(b, paint)
            paint.shader = android.graphics.RadialGradient(w * .88f, h * .08f, w * .48f,
                intArrayOf(if (darkTheme) 0x44B85D91 else 0x55FF9AD1, 0x00FF9AD1), null, android.graphics.Shader.TileMode.CLAMP)
            canvas.drawRect(b, paint)
            paint.shader = android.graphics.RadialGradient(w * .12f, h * .88f, w * .42f,
                intArrayOf(if (darkTheme) 0x4431496E else 0x5531496E, 0x0031496E), null, android.graphics.Shader.TileMode.CLAMP)
            canvas.drawRect(b, paint)
            paint.shader = android.graphics.RadialGradient(w * .58f, h * .78f, w * .34f,
                intArrayOf(0x44B39DDB, 0x00B39DDB), null, android.graphics.Shader.TileMode.CLAMP)
            canvas.drawRect(b, paint)
            paint.shader = null
            paint.color = if (darkTheme) 0x1631496E else 0x147B6AA8
            paint.style = android.graphics.Paint.Style.FILL
            for (y in 24..h.toInt() step 54) for (x in 20..w.toInt() step 58) {
                canvas.drawCircle(x + (y % 3) * 5f, y.toFloat(), 1.5f, paint)
            }
            paint.shader = android.graphics.RadialGradient(w * .08f, h * .30f, w * .22f,
                intArrayOf(if (darkTheme) 0x2631496E else 0x20FF8FBE, 0x00000000), null, android.graphics.Shader.TileMode.CLAMP)
            canvas.drawCircle(w * .08f, h * .30f, w * .22f, paint)
            paint.shader = android.graphics.RadialGradient(w * .94f, h * .62f, w * .25f,
                intArrayOf(if (darkTheme) 0x2231496E else 0x1E31496E, 0x00000000), null, android.graphics.Shader.TileMode.CLAMP)
            canvas.drawCircle(w * .94f, h * .62f, w * .25f, paint)
            paint.shader = null
        }
        override fun setAlpha(alpha: Int) {}
        override fun setColorFilter(colorFilter: android.graphics.ColorFilter?) {}
        override fun getOpacity(): Int = android.graphics.PixelFormat.TRANSLUCENT
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}

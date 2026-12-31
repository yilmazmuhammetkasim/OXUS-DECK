package com.oxusdeck.client;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.View;

/**
 * Ultra-lightweight native vector icon renderer for OXUS DECK Android.
 * Draws all 36 Lucide-style 24x24 studio icons using pure API-1 Canvas/Path/RectF primitives
 * so it works identically on Android 4.4 KitKat (API 19) through Android 15+ with zero dependencies.
 */
public class OxusIconView extends View {

    private String iconName = "monitor";
    private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF rect = new RectF();

    public OxusIconView(Context context) {
        super(context);
        strokePaint.setStyle(Paint.Style.STROKE);
        strokePaint.setStrokeCap(Paint.Cap.ROUND);
        strokePaint.setStrokeJoin(Paint.Join.ROUND);
        strokePaint.setStrokeWidth(2.0f);
        strokePaint.setColor(Color.WHITE);

        fillPaint.setStyle(Paint.Style.FILL);
        fillPaint.setColor(Color.WHITE);
    }

    public void setIcon(String name, int color) {
        this.iconName = (name != null && name.length() > 0) ? name : "monitor";
        strokePaint.setColor(color);
        fillPaint.setColor(color);
        invalidate();
    }

    private void r(float l, float t, float r, float b) {
        rect.set(l, t, r, b);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;

        float size = Math.min(w, h);
        float scale = size / 24f;
        float dx = (w - size) * 0.5f;
        float dy = (h - size) * 0.5f;

        canvas.save();
        canvas.translate(dx, dy);
        canvas.scale(scale, scale);

        path.reset();
        String key = iconName != null ? iconName : "monitor";

        if ("monitor".equals(key)) {
            r(2f, 3f, 22f, 17f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
            canvas.drawLine(8f, 21f, 16f, 21f, strokePaint);
            canvas.drawLine(12f, 17f, 12f, 21f, strokePaint);
        } else if ("gamepad".equals(key)) {
            r(2f, 6f, 22f, 18f);
            canvas.drawRoundRect(rect, 4f, 4f, strokePaint);
            canvas.drawLine(6f, 12f, 10f, 12f, strokePaint);
            canvas.drawLine(8f, 10f, 8f, 14f, strokePaint);
            canvas.drawCircle(15.5f, 13.5f, 1.1f, fillPaint);
            canvas.drawCircle(18.5f, 10.5f, 1.1f, fillPaint);
        } else if ("message".equals(key)) {
            path.moveTo(21f, 15f);
            path.lineTo(21f, 5f);
            path.lineTo(3f, 5f);
            path.lineTo(3f, 20f);
            path.lineTo(7f, 16f);
            path.lineTo(21f, 16f);
            path.close();
            canvas.drawPath(path, strokePaint);
        } else if ("coffee".equals(key)) {
            r(3f, 8f, 16f, 19f);
            canvas.drawRoundRect(rect, 2.5f, 2.5f, strokePaint);
            r(14f, 9f, 21f, 16f);
            canvas.drawArc(rect, -90f, 180f, false, strokePaint);
            canvas.drawLine(6f, 3f, 6f, 5.5f, strokePaint);
            canvas.drawLine(10f, 3f, 10f, 5.5f, strokePaint);
            canvas.drawLine(14f, 3f, 14f, 5.5f, strokePaint);
        } else if ("flag".equals(key)) {
            canvas.drawLine(5f, 21f, 5f, 3f, strokePaint);
            path.moveTo(5f, 4f);
            path.lineTo(19f, 4f);
            path.lineTo(16.5f, 9f);
            path.lineTo(19f, 14f);
            path.lineTo(5f, 14f);
            canvas.drawPath(path, strokePaint);
        } else if ("mic".equals(key)) {
            r(9f, 2f, 15f, 13f);
            canvas.drawRoundRect(rect, 3f, 3f, strokePaint);
            r(5f, 5f, 19f, 17f);
            canvas.drawArc(rect, 0f, 180f, false, strokePaint);
            canvas.drawLine(12f, 17f, 12f, 21f, strokePaint);
            canvas.drawLine(8f, 21f, 16f, 21f, strokePaint);
        } else if ("mic_off".equals(key)) {
            r(9f, 2f, 15f, 13f);
            canvas.drawRoundRect(rect, 3f, 3f, strokePaint);
            r(5f, 5f, 19f, 17f);
            canvas.drawArc(rect, 0f, 180f, false, strokePaint);
            canvas.drawLine(12f, 17f, 12f, 21f, strokePaint);
            canvas.drawLine(3f, 3f, 21f, 21f, strokePaint);
        } else if ("volume".equals(key) || "volume_up".equals(key)) {
            path.moveTo(3f, 9f);
            path.lineTo(7f, 9f);
            path.lineTo(12f, 5f);
            path.lineTo(12f, 19f);
            path.lineTo(7f, 15f);
            path.lineTo(3f, 15f);
            path.close();
            canvas.drawPath(path, strokePaint);
            r(11.5f, 8f, 17.5f, 16f);
            canvas.drawArc(rect, -55f, 110f, false, strokePaint);
            r(11f, 4.5f, 21.5f, 19.5f);
            canvas.drawArc(rect, -55f, 110f, false, strokePaint);
        } else if ("volume_down".equals(key)) {
            path.moveTo(4f, 9f);
            path.lineTo(8f, 9f);
            path.lineTo(13f, 5f);
            path.lineTo(13f, 19f);
            path.lineTo(8f, 15f);
            path.lineTo(4f, 15f);
            path.close();
            canvas.drawPath(path, strokePaint);
            r(13f, 8f, 19f, 16f);
            canvas.drawArc(rect, -55f, 110f, false, strokePaint);
        } else if ("volume_x".equals(key)) {
            path.moveTo(3f, 9f);
            path.lineTo(7f, 9f);
            path.lineTo(12f, 5f);
            path.lineTo(12f, 19f);
            path.lineTo(7f, 15f);
            path.lineTo(3f, 15f);
            path.close();
            canvas.drawPath(path, strokePaint);
            canvas.drawLine(16f, 9f, 21f, 15f, strokePaint);
            canvas.drawLine(21f, 9f, 16f, 15f, strokePaint);
        } else if ("camera".equals(key)) {
            r(2f, 6f, 22f, 19f);
            canvas.drawRoundRect(rect, 2.5f, 2.5f, strokePaint);
            path.moveTo(8f, 6f);
            path.lineTo(9.5f, 3.5f);
            path.lineTo(14.5f, 3.5f);
            path.lineTo(16f, 6f);
            canvas.drawPath(path, strokePaint);
            canvas.drawCircle(12f, 12.5f, 3.5f, strokePaint);
        } else if ("radio".equals(key)) {
            canvas.drawCircle(12f, 12f, 2.2f, fillPaint);
            r(7f, 7f, 17f, 17f);
            canvas.drawArc(rect, -45f, 90f, false, strokePaint);
            canvas.drawArc(rect, 135f, 90f, false, strokePaint);
            r(3f, 3f, 21f, 21f);
            canvas.drawArc(rect, -45f, 90f, false, strokePaint);
            canvas.drawArc(rect, 135f, 90f, false, strokePaint);
        } else if ("circle_dot".equals(key)) {
            canvas.drawCircle(12f, 12f, 9f, strokePaint);
            canvas.drawCircle(12f, 12f, 3.2f, fillPaint);
        } else if ("rewind".equals(key)) {
            path.moveTo(11f, 6f);
            path.lineTo(3f, 12f);
            path.lineTo(11f, 18f);
            path.close();
            path.moveTo(21f, 6f);
            path.lineTo(13f, 12f);
            path.lineTo(21f, 18f);
            path.close();
            canvas.drawPath(path, strokePaint);
        } else if ("music".equals(key)) {
            path.moveTo(9f, 18f);
            path.lineTo(9f, 5f);
            path.lineTo(20f, 3f);
            path.lineTo(20f, 16f);
            canvas.drawPath(path, strokePaint);
            canvas.drawCircle(6.5f, 18f, 2.5f, strokePaint);
            canvas.drawCircle(17.5f, 16f, 2.5f, strokePaint);
        } else if ("bell".equals(key)) {
            path.moveTo(18f, 16f);
            path.lineTo(18f, 10f);
            r(6f, 4f, 18f, 16f);
            path.arcTo(rect, 0f, -180f, false);
            path.lineTo(6f, 16f);
            path.lineTo(4f, 18f);
            path.lineTo(20f, 18f);
            path.close();
            canvas.drawPath(path, strokePaint);
            r(9.5f, 18f, 14.5f, 21.5f);
            canvas.drawArc(rect, 0f, 180f, false, strokePaint);
        } else if ("zap".equals(key)) {
            path.moveTo(13f, 2f);
            path.lineTo(4f, 13.5f);
            path.lineTo(11.5f, 13.5f);
            path.lineTo(10.5f, 22f);
            path.lineTo(20f, 10.5f);
            path.lineTo(12.5f, 10.5f);
            path.close();
            canvas.drawPath(path, strokePaint);
        } else if ("trophy".equals(key)) {
            path.moveTo(7f, 4f);
            path.lineTo(17f, 4f);
            path.lineTo(16f, 11f);
            path.quadTo(12f, 15f, 8f, 11f);
            path.close();
            canvas.drawPath(path, strokePaint);
            canvas.drawLine(12f, 14f, 12f, 19f, strokePaint);
            canvas.drawLine(8f, 20f, 16f, 20f, strokePaint);
            r(3f, 5f, 7.5f, 11f);
            canvas.drawArc(rect, 90f, 180f, false, strokePaint);
            r(16.5f, 5f, 21f, 11f);
            canvas.drawArc(rect, -90f, 180f, false, strokePaint);
        } else if ("alert".equals(key)) {
            path.moveTo(12f, 3f);
            path.lineTo(21.5f, 20f);
            path.lineTo(2.5f, 20f);
            path.close();
            canvas.drawPath(path, strokePaint);
            canvas.drawLine(12f, 9f, 12f, 14f, strokePaint);
            canvas.drawCircle(12f, 17f, 1.0f, fillPaint);
        } else if ("sparkles".equals(key)) {
            path.moveTo(12f, 3f);
            path.lineTo(14f, 10f);
            path.lineTo(21f, 12f);
            path.lineTo(14f, 14f);
            path.lineTo(12f, 21f);
            path.lineTo(10f, 14f);
            path.lineTo(3f, 12f);
            path.lineTo(10f, 10f);
            path.close();
            canvas.drawPath(path, strokePaint);
        } else if ("stop".equals(key)) {
            r(5f, 5f, 19f, 19f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
        } else if ("play".equals(key)) {
            path.moveTo(6f, 4f);
            path.lineTo(20f, 12f);
            path.lineTo(6f, 20f);
            path.close();
            canvas.drawPath(path, strokePaint);
        } else if ("skip_next".equals(key)) {
            path.moveTo(5f, 5f);
            path.lineTo(15f, 12f);
            path.lineTo(5f, 19f);
            path.close();
            canvas.drawPath(path, strokePaint);
            canvas.drawLine(19f, 5f, 19f, 19f, strokePaint);
        } else if ("skip_prev".equals(key)) {
            path.moveTo(19f, 5f);
            path.lineTo(9f, 12f);
            path.lineTo(19f, 19f);
            path.close();
            canvas.drawPath(path, strokePaint);
            canvas.drawLine(5f, 5f, 5f, 19f, strokePaint);
        } else if ("keyboard".equals(key)) {
            r(2f, 5f, 22f, 19f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
            canvas.drawLine(6f, 9f, 6.5f, 9f, strokePaint);
            canvas.drawLine(10f, 9f, 10.5f, 9f, strokePaint);
            canvas.drawLine(14f, 9f, 14.5f, 9f, strokePaint);
            canvas.drawLine(18f, 9f, 18.5f, 9f, strokePaint);
            canvas.drawLine(7f, 15f, 17f, 15f, strokePaint);
        } else if ("globe".equals(key)) {
            canvas.drawCircle(12f, 12f, 9f, strokePaint);
            canvas.drawLine(3f, 12f, 21f, 12f, strokePaint);
            r(8f, 3f, 16f, 21f);
            canvas.drawOval(rect, strokePaint);
        } else if ("terminal".equals(key)) {
            path.moveTo(4f, 17f);
            path.lineTo(10f, 11.5f);
            path.lineTo(4f, 6f);
            canvas.drawPath(path, strokePaint);
            canvas.drawLine(12f, 18f, 20f, 18f, strokePaint);
        } else if ("screenshot".equals(key)) {
            canvas.drawCircle(6.5f, 6.5f, 2.5f, strokePaint);
            canvas.drawCircle(6.5f, 17.5f, 2.5f, strokePaint);
            canvas.drawLine(8.5f, 8.2f, 20f, 18f, strokePaint);
            canvas.drawLine(8.5f, 15.8f, 20f, 6f, strokePaint);
        } else if ("lock".equals(key)) {
            r(4f, 11f, 20f, 21f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
            r(7.5f, 3.5f, 16.5f, 14.5f);
            canvas.drawArc(rect, 180f, 180f, false, strokePaint);
            canvas.drawLine(7.5f, 9f, 7.5f, 11f, strokePaint);
            canvas.drawLine(16.5f, 9f, 16.5f, 11f, strokePaint);
        } else if ("layers".equals(key)) {
            path.moveTo(12f, 3f);
            path.lineTo(21f, 8f);
            path.lineTo(12f, 13f);
            path.lineTo(3f, 8f);
            path.close();
            canvas.drawPath(path, strokePaint);
            path.reset();
            path.moveTo(3f, 12.5f);
            path.lineTo(12f, 17.5f);
            path.lineTo(21f, 12.5f);
            path.moveTo(3f, 16.5f);
            path.lineTo(12f, 21.5f);
            path.lineTo(21f, 16.5f);
            canvas.drawPath(path, strokePaint);
        } else if ("arrow_right".equals(key)) {
            canvas.drawLine(4f, 12f, 19f, 12f, strokePaint);
            path.moveTo(13f, 6f);
            path.lineTo(19.5f, 12f);
            path.lineTo(13f, 18f);
            canvas.drawPath(path, strokePaint);
        } else if ("headphones".equals(key)) {
            r(3.5f, 4f, 20.5f, 20f);
            canvas.drawArc(rect, 180f, 180f, false, strokePaint);
            r(3f, 13f, 7.5f, 20f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
            r(16.5f, 13f, 21f, 20f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
        } else if ("sliders".equals(key)) {
            canvas.drawLine(5f, 4f, 5f, 20f, strokePaint);
            canvas.drawLine(12f, 4f, 12f, 20f, strokePaint);
            canvas.drawLine(19f, 4f, 19f, 20f, strokePaint);
            canvas.drawLine(3f, 14f, 7f, 14f, strokePaint);
            canvas.drawLine(10f, 8f, 14f, 8f, strokePaint);
            canvas.drawLine(17f, 16f, 21f, 16f, strokePaint);
        } else if ("power".equals(key)) {
            canvas.drawLine(12f, 3f, 12f, 11f, strokePaint);
            r(4f, 5f, 20f, 21f);
            canvas.drawArc(rect, -55f, 290f, false, strokePaint);
        } else if ("folder".equals(key)) {
            path.moveTo(3f, 6f);
            path.lineTo(9.5f, 6f);
            path.lineTo(11.5f, 8.5f);
            path.lineTo(21f, 8.5f);
            path.lineTo(21f, 19f);
            path.lineTo(3f, 19f);
            path.close();
            canvas.drawPath(path, strokePaint);
        } else {
            r(2f, 3f, 22f, 17f);
            canvas.drawRoundRect(rect, 2f, 2f, strokePaint);
            canvas.drawLine(8f, 21f, 16f, 21f, strokePaint);
            canvas.drawLine(12f, 17f, 12f, 21f, strokePaint);
        }

        canvas.restore();
    }
}

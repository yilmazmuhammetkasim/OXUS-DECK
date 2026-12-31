package com.oxusdeck.client;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

/**
 * Anti-aliased rounded-corner CENTER_CROP image view for OXUS DECK keys.
 * Uses pure API-1 BitmapShader + Matrix so corners stay crisp on any aspect ratio on Android 4.4+.
 */
public class OxusKeyImageView extends View {

    private Bitmap bitmap;
    private BitmapShader shader;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Matrix matrix = new Matrix();
    private final RectF bounds = new RectF();
    private float cornerRadius = 18f;

    public OxusKeyImageView(Context context) {
        super(context);
    }

    public void setImage(Bitmap bmp, float radiusPx) {
        this.bitmap = bmp;
        this.cornerRadius = radiusPx;
        if (bmp != null && !bmp.isRecycled()) {
            this.shader = new BitmapShader(bmp, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            this.paint.setShader(this.shader);
        } else {
            this.shader = null;
            this.paint.setShader(null);
        }
        updateShaderMatrix();
        invalidate();
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        bounds.set(0f, 0f, w, h);
        updateShaderMatrix();
    }

    private void updateShaderMatrix() {
        if (bitmap == null || bitmap.isRecycled() || shader == null) return;
        float vw = bounds.width();
        float vh = bounds.height();
        if (vw <= 0f || vh <= 0f) return;

        float bw = bitmap.getWidth();
        float bh = bitmap.getHeight();
        if (bw <= 0f || bh <= 0f) return;

        float scale;
        float dx = 0f;
        float dy = 0f;
        if (bw * vh > vw * bh) {
            scale = vh / bh;
            dx = (vw - bw * scale) * 0.5f;
        } else {
            scale = vw / bw;
            dy = (vh - bh * scale) * 0.5f;
        }
        matrix.reset();
        matrix.setScale(scale, scale);
        matrix.postTranslate(dx, dy);
        shader.setLocalMatrix(matrix);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (shader == null || bitmap == null || bitmap.isRecycled()) return;
        canvas.drawRoundRect(bounds, cornerRadius, cornerRadius, paint);
    }
}

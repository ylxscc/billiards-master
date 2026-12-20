<script>
export default {
  onLaunch() {
    console.log('桌球大师启动')
  }
}
</script>

<style>
/* 全局重置：横竖屏都保持游戏区居中、禁止页面滚动 */
page {
  height: 100%;
  background-color: #0b1220;
  overflow: hidden;
}

view,
text,
button,
canvas {
  box-sizing: border-box;
}
</style>

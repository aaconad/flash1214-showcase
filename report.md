# 小派 Plus（Pi Plus）踢球策略训练报告

日期：2026-12-14  
机器：联想笔记本，Ubuntu 22.04.5，RTX 5060 Laptop 8GB，内存 16GB

---

## 0. 摘要

本次任务完成了小派 Plus 人形机器人踢球动作跟踪策略的离线训练闭环：

1. 在没有预装环境、只有 30GB 根分区的 Ubuntu 22.04 上，搭建了 **Isaac Sim 5.1 + Isaac Lab 2.3.2 + RSL-RL** 训练环境；
2. 把训练工程 `Mini-Pi-Plus_BeyondMimic` 装进同一环境，并适配到 Lab 2.3.2 / RSL-RL 3.x 的接口；
3. 用官方足球动作 `pi_plus_goal.npz`（245 帧，50Hz，约 4.9s）训练了 3000 轮 PPO，导出 ONNX，并在 MuJoCo 中回放验证；
4. 验证了训练数据（`zxr_train_data`）的 119 维观测 / 22 维动作格式与训练工程一致，并梳理了训练、部署两套关节顺序。

**训练结果**：Mean reward 从 -0.56 升到 **10.20**，回合长度从 10 步升到 **285 步（约 5.7s）**；MuJoCo 回放中机器人能保持站立并复现抬腿、前摆的踢球动作。策略尚未完全复刻参考（见第 6 节误差指标），但已经可以用于部署链路验证。

**尚未完成**：真机部署、「先走 2 米再踢球」的组合、动作触发入口确认、仿真手腕与真机头部的关节映射确认。

---

## 1. 任务背景与目标

目标：让小派 Plus 先在仿真里学会踢球，再部署到机器人上，最终实现「先往前走到 2 米处，紧接着踢球」。

现有基础：

- 机器人实测采集的运动数据包 `zxr_train_data`（10 个动作 + 7 个足球动作 + 4 个 ONNX）；
- 高擎开源的训练工程 `Mini-Pi-Plus_BeyondMimic`；
- 一份 784 行实操教程和 7 个配套脚本；
- 真机部署脚本 `zxr-deploy` 和 SDK 接口报告（D 盘 `Harmes Workspace`）。

---

## 2. 环境与硬件

### 2.1 硬件 / 系统

| 项目 | 值 |
|---|---|
| GPU | NVIDIA GeForce RTX 5060 Laptop GPU，8151 MiB |
| 驱动 | 580.196.07，**open 内核模块**（`nvidia-driver-580-open`，`Dual MIT/GPL`） |
| CPU | Intel Core Ultra 7 251HX |
| 内存 | 16 GB（无 swap） |
| 磁盘 | 根分区 30GB；从 D 盘腾出 30GB 新建 `/dev/nvme0n1p7`，挂载 `/opt/piplus` |
| 系统 | Ubuntu 22.04.5 LTS，内核 6.8.0-149 |

### 2.2 软件版本

| 组件 | 版本 | 说明 |
|---|---|---|
| Isaac Sim | 5.1.0.0 | `isaacsim[all,extscache]`，来自 pypi.nvidia.cn |
| Isaac Lab | v2.3.2（`isaaclab` 0.54.2） | GitCode 镜像克隆 |
| RSL-RL | **3.1.2** | Lab 2.3.2 要求 ≥3.0.1，2.3.1 不可用 |
| PyTorch | 2.7.0+cu128 | RTX 50 系（Blackwell）必需 cu128 |
| torchvision | 0.22.0+cu128 | |
| torchaudio | 2.7.0+cu128 | Isaac Sim 依赖 |
| tensordict | 0.12.4 | 0.15.x 需要 torch≥2.11，与 2.7 冲突 |
| numpy | 1.26.0 | Isaac Sim 5.1 要求 |
| Python | 3.11.18 | conda 环境 `/opt/piplus/envs/isaaclab` |
| Miniforge | conda 26.9.4 | `/opt/piplus/miniforge3` |
| whole_body_tracking | 0.1.0 | 训练工程，editable 安装 |

### 2.3 环境安装过程中解决的主要问题

| # | 问题 | 现象 | 解决 |
|---|---|---|---|
| 1 | 驱动模块不匹配 | `nvidia-smi` 报 `No devices were found`，内核日志 `requires use of the NVIDIA open kernel modules` | 装 `nvidia-driver-580-open`，移除闭源模块包 |
| 2 | GPU 致命错误 | 核日志 `Xid 31 MMU Fault`、`GPU recovery action: Node Reboot Required`，CUDA 不可用 | 重启机器后恢复；之后确认 `torch.cuda.is_available()=True` |
| 3 | 磁盘不足 | 根分区仅 30GB、剩 12GB，装不下 Isaac Sim | 从 D 盘压缩出 30GB，新建 ext4 分区挂到 `/opt/piplus`，写入 fstab |
| 4 | 下载源不通 | `pypi.nvidia.com`、`github.com` 超时 | Isaac Sim 用 `pypi.nvidia.cn`；PyTorch 用阿里镜像；Isaac Lab 用 GitCode；训练工程用 GitHub API 下载 tarball |
| 5 | pip 临时目录写满根分区 | pip 下载缓存落在 `/tmp`，根分区告急 | 设 `TMPDIR=/opt/piplus/tmp`，清理 apt/snap 缓存 |
| 6 | `flatdict` 构建失败 | `ModuleNotFoundError: No module named 'pkg_resources'` | setuptools 84 移除了 pkg_resources，回退 `setuptools==80.9.0` |
| 7 | rsl-rl 2.3.1 不能用 | `train.py` 打印最低版本 3.0.1 后退出；代码用到 3.x 的 `DistillationRunner` | 改用 rsl-rl-lib 3.1.2 |
| 8 | pip 安装连带升级 torch | 装 rsl-rl 3.1.2 时 torch 升到 2.15.0+cu132，tensordict 升到 0.15.7 | 降回 torch 2.7.0+cu128（`--no-deps` 本地 wheel），tensordict 降到 0.12.4 |
| 9 | 训练工程 API 差异 | `dump_pickle` 被 Lab 2.3.2 删除；`play.py` 用了 `runner.obs_normalizer` 和旧的 `get_observations()` 返回值 | 改 `train.py`、`play.py` 适配 3.x（见 3.2） |
| 10 | Isaac Sim GUI 内存高 | GUI 回放进程占用 10GB+，16GB 内存机器上被内核 OOM 杀掉 | 训练/回放用 `--headless`；可视化用 MuJoCo 离屏渲染或 TensorBoard |

---

## 3. 训练工程与数据

### 3.1 训练工程

- 位置：`/opt/piplus/src/piplus-s-tracking`
- 来源：`HighTorque-Robotics/Mini-Pi-Plus_BeyondMimic`（GitHub API tarball，约 1.6GB）
- 内含：`pi_plus_20dof.urdf`、`pi_20dof.xml`、5 个动作 NPZ、GMR 重定向源码
- 任务注册名：`Tracking-Flat-PI-Plus-Wo-v0`
- 观测 119 维，动作 22 维

### 3.2 为 2.3.2 / 3.1.2 做的两处补丁

1. `scripts/rsl_rl/train.py`：移除 `from isaaclab.utils.io import dump_pickle` 及两行 `dump_pickle(...)` 调用（Lab 2.3.2 删除了该函数，配置仍保存为 yaml）。
2. `scripts/rsl_rl/play.py`：
   - `ppo_runner.obs_normalizer` → 从 `ppo_runner.alg.policy.actor_obs_normalizer` 取（3.x 归一化在 policy 内部）；
   - `obs, _ = env.get_observations()` → `obs = env.get_observations()`（3.x 只返回观测）。

### 3.3 关节顺序（重要）

实测方式：headless 起环境后打印 `robot.joint_names`。

- **仿真的 articulation 顺序 == `assets/policy_joints.txt` 的 policy 顺序**（左右交替）：  
  `l_hip_pitch, l_shoulder_pitch, r_hip_pitch, r_shoulder_pitch, ...`，最后两维是 `l_wrist / r_wrist`。
- 因此 `zxr_train_data` 的 NPZ **不需要重排**，直接喂 `--motion_file` 即可。
- URDF 文件里「一条腿连着排」的书写顺序不是仿真顺序，不能按文本顺序转换。
- **真机 `/rbt_state` 顺序与仿真不同**（22 关节）：  
  左腿 6 → 右腿 6 → 左臂 4 → 右臂 4 → `head_yaw` → `head_pitch`，**没有手腕**。
- 真机 22 个关节 = 腿 12 + 臂 8 + 头 2（`PiPlus_S_12L8A0G2H0W`）；仿真 22 个活动关节 = 腿 12 + 臂 8 + 腕 2，头部为 fixed。
- 部署时仿真输出 → 真机前 20 个关节的列映射：  
  `[0,4,8,12,16,20, 2,6,10,14,18,21, 1,5,9,13, 3,7,11,15]`；  
  仿真第 17、19 列（手腕）真机没有对应，头部两轴也没有被训练。

### 3.4 可用数据

| 数据 | 说明 | 能否用 |
|---|---|---|
| 工程自带 `source/motion/.../npz/` 5 个（含 `pi_plus_goal`） | 23 刚体，50Hz | ✅ |
| `zxr_train_data/football_data/` 7 个（射门/推人/对抗/切步/大脚） | 23 刚体，policy 顺序 | ✅ |
| `zxr_train_data/motion/` 10 个（起势、24 式、套路等） | 23 刚体，policy 顺序 | ✅ |
| `motion/actions123_model3746.npz` | **27 刚体** | ❌ 与任务 23 刚体不匹配 |

---

## 4. 训练配置

| 参数 | 值 |
|---|---|
| 任务 | `Tracking-Flat-PI-Plus-Wo-v0` |
| 参考动作 | `pi_plus_goal.npz`（245 帧，4.9s） |
| 并行环境 | 256 |
| 总迭代 | 3000 |
| 每环境采样步数 | 24 |
| 总步数 | 18,432,000 |
| 种子 | 42 |
| PPO | lr 1e-3（adaptive，desired_kl 0.01），γ 0.99，λ 0.95，entropy 0.005，5 epochs，4 minibatches |
| 网络 | actor/critic [512, 256, 128]，ELU |
| 保存间隔 | 250 轮 |
| 动作缩放 | 髋/腿 0.094，臂 0.167 |
| PD | 髋/腿 kp 80、kd 1.1；臂 kp 30、kd 0.6 |
| 统计 | 每次迭代约 0.91s，吞吐约 6600~6850 steps/s，总耗时约 45 分 41 秒 |

复现命令：

```bash
source /opt/piplus/activate.sh
cd /opt/piplus/src/piplus-s-tracking
python scripts/rsl_rl/train.py --task Tracking-Flat-PI-Plus-Wo-v0 \
  --motion_file source/motion/hightorque/pi_plus/npz/pi_plus_goal.npz \
  --num_envs 256 --max_iterations 3000 --seed 42 \
  --experiment_name pi_plus_flat --run_name goal01 \
  --logger tensorboard --save_interval 250 --headless
```

---

## 5. 训练结果

### 5.1 总体

| 指标 | 初始 | 最终 |
|---|---|---|
| Mean reward | -0.56（最低 -3.69 @ 第 23 轮） | **10.20**（最高 11.97） |
| 回合长度 | 10 步 | **285 步（约 5.7s）**（最大 327.9） |
| 训练进度 | — | 3000/3000 轮完成 |

![奖励与回合长度曲线](images/01_reward_curve.png)

### 5.2 跟踪误差与终止比例

![训练指标面板](images/02_metrics_panel.png)

最终（第 2999 轮）指标：

| 指标 | 值 |
|---|---|
| anchor 位置误差（L2） | 0.3685 m |
| body 位置误差（L2） | 0.1464 m |
| 关节位置误差（22 关节 L2） | 2.2245 rad（约 0.47 rad/关节 RMS） |
| anchor 旋转误差 | 0.7629 |
| 终止：ee_body_pos | 61.3% |
| 终止：time_out | 29.0% |
| 终止：anchor_pos | 12.4% |
| 终止：anchor_ori | 8.5% |

### 5.3 各阶段（每 250 轮抽样）

| 迭代 | Mean reward | 回合长度 | anchor_pos 误差 | joint_pos 误差 | ee_body_pos 终止 |
|---|---|---|---|---|---|
| 0 | -0.56 | 10.0 | 0.117 | 1.594 | 99.6% |
| 250 | 0.29 | 56.9 | 0.348 | 1.913 | 55.2% |
| 500 | 1.76 | 62.5 | 0.243 | 2.084 | 93.4% |
| 1000 | 2.94 | 65.6 | 0.264 | 2.056 | 96.9% |
| 1500 | 4.22 | 114.9 | 0.416 | 2.148 | 97.1% |
| 2000 | 7.37 | 220.7 | 0.382 | 2.262 | 83.8% |
| 2500 | 8.62 | 260.6 | 0.444 | 2.083 | 67.4% |
| 2999 | 10.20 | 285.3 | 0.369 | 2.225 | 61.3% |

**解读**：奖励和回合长度持续上升，说明策略学会「活得久、跟得上」；但关节跟踪误差仍在 2.2（L2）左右，ee_body_pos 终止占比仍有 61%，说明动作细节、落脚和末端位置还没有完全贴合参考。需要更长训练或更大并行数继续提升。

### 5.4 参考 vs 策略

![参考与策略对比](images/03_compare_labeled.png)

- 左=参考动作渲染，右=训练后的策略在 MuJoCo 中回放。
- 参考动作最大关节变化：r_thigh 1.86 rad、l_hip_roll 1.82 rad、l_thigh 1.79 rad、l_elbow 1.79 rad。
- 策略能站立、抬腿、前摆，整体节奏跟参考接近，但幅度和姿态仍有偏差。

策略动作帧（每 0.5 秒一帧）：

![策略动作帧](images/04_policy_frames.png)

动图对比（左参考、右策略）：

![对比动图](images/05_kick_compare.gif)

---

## 6. 导出与回放

- 训练日志：`/opt/piplus/logs/formal-goal01.log`
- 训练目录：`/opt/piplus/src/piplus-s-tracking/logs/rsl_rl/pi_plus_flat/2026-12-14_18-22-23_goal01/`
- 检查点：`model_0.pt` … `model_2999.pt`（每 250 轮一次；单个约 6MB）
- 导出 ONNX（`exported/`）：
  - `model_2999.onnx`：完整图，输入 `obs[1,119] + time_step[1,1]`，输出包含 actions、joint_pos、joint_vel、body_pos_w 等（用于 MuJoCo sim2sim）；
  - `model_2999_action.onnx`：纯动作图，`obs[1,119] → actions[1,22]`（设备部署用）。
- ONNX 元数据已包含：`joint_names`、`default_joint_pos`、`joint_stiffness`、`joint_damping`、`action_scale`、`anchor_body_name`、`body_names`。
- MuJoCo 回放视频（未放进本包，仅本机）：`/opt/piplus/logs/kick_compare.mp4`、`kick_close.mp4`

可视化方式：

```bash
# TensorBoard（训练曲线，实时）
cd /opt/piplus/src/piplus-s-tracking
/opt/piplus/envs/isaaclab/bin/tensorboard --logdir logs/rsl_rl --port 6006

# MuJoCo 无窗口录制（参考 + 策略对比的思路：两段视频再拼接）
MUJOCO_GL=egl python /opt/piplus/tools/sim2sim_record.py --robot pi_plus \
  --motion_file source/motion/hightorque/pi_plus/npz/pi_plus_goal.npz \
  --xml_path source/whole_body_tracking/whole_body_tracking/assets/hightorque/pi_plus/mjcf/pi_20dof.xml \
  --policy_path logs/rsl_rl/pi_plus_flat/2026-12-14_18-22-23_goal01/exported/model_2999.onnx \
  --out /tmp/kick.mp4 --seconds 6
```

---

## 7. 「先走 2 米再踢球」与真机部署方案

### 7.1 已确认的部署链路

- 机器人：Orin 平台、ROS1 noetic、用户 `nvidia`（SSH）；
- 腿：假手柄 `/joy_input`（60Hz）→ `/humanoid_driver` → `/joy_teleop` → `/sim2real_master_node`；
- 头/关节角：`/pi_plus_absolute`（50Hz 连续发）；
- 动作库：`param.yaml` 注册动作（`policy_change_config`，含 `back_to_walk`、`back_to_zero`、`loop`、`require`），每个动作一套 `*.yaml + *.json + *.trt/.rknn`，机器人端有 `*.boost` 打包与 reload；
- 只有 `/fsm_state == 5`（站立就绪）时才允许发运动指令。

### 7.2 推荐路线

1. **走路**：用机器人现有 SDK 行走能力，通过 `zxr_move.py` 假手柄前进，按里程计/时长到 2 米后停住；
2. **踢球**：切到本次训练的踢球动作包（建议在 `param.yaml` 中设 `back_to_walk: true`，踢完自动回走）；
3. **动作包**：用 `model_2999_action.onnx` + 设备顺序的 `motion.json` + `motion.yaml`（PD、缩放、默认位、限幅）+ `param.yaml`，在 Orin 上转 TensorRT；
4. **安全**：先空载开环回放，对齐零位/方向，再闭环；确认 `fsm_state`。

### 7.3 待确认 / 风险

- 踢球动作的触发入口（摇杆按键 / 服务 / 动作库 reload）——需要机器人端 `test_dance0930/USAGE.md`、`codex_staging` 的触发记录；
- 22 关节的 wrist↔head 映射（仿真手腕、真机头部），部署前必须确认；
- 走 2 米的里程计来源（`/rbt_state` 无位置，教程提到 `/pose` 无位置）；
- 设备侧 `sdk_joints.txt` / `sdk_bodies.txt` 需要从机器人/RoboCup 工程补齐。

---

## 8. 结论

- ✅ 环境已搭好并验证：Isaac Sim 5.1、Isaac Lab 2.3.2、rsl-rl 3.1.2、torch 2.7.0+cu128，训练/回放/导出均可用。
- ✅ 训练工程已安装并适配，踢球策略训练 3000 轮完成，指标持续改善。
- ✅ 已导出可部署的 119→22 ONNX；MuJoCo 回放证明策略可稳定站立并复现踢球动作。
- ⚠️ 动作精度尚未达到完全复刻；建议继续训练（更大并行/更多轮次）或加入域随机化。
- ⚠️ 真机部署和「走 2 米 + 踢球」组合需要机器人侧信息（IP、触发入口、sdk 关节表）才能继续。

---

## 9. 本包文件

```
report.md                     本报告
images/01_reward_curve.png    奖励/回合长度曲线
images/02_metrics_panel.png   跟踪误差、终止比例、吞吐
images/03_compare_labeled.png 参考 vs 策略（4 个时刻）
images/04_policy_frames.png   策略动作帧
images/05_kick_compare.gif    参考 vs 策略动图
```

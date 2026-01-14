/**
 * 数据管理模块
 * 使用 localStorage 模拟后端数据库
 */

const DataManager = {
    // 初始化数据
    init: function() {
        if (!localStorage.getItem('library_seats')) {
            this.initSeats();
        }
        if (!localStorage.getItem('library_users')) {
            this.initUsers();
        }
        if (!localStorage.getItem('library_records')) {
            localStorage.setItem('library_records', JSON.stringify([]));
        }
    },

    // 初始化座位数据
    initSeats: function() {
        const floors = [
            {
                level: 1,
                name: "1楼 - 普通自习室",
                type: "normal",
                rows: 5,
                cols: 8,
                seats: []
            },
            {
                level: 2,
                name: "2楼 - 电子阅览室",
                type: "computer",
                rows: 4,
                cols: 6,
                seats: []
            },
            {
                level: 3,
                name: "3楼 - 休闲沙发区",
                type: "sofa",
                rows: 3,
                cols: 5,
                seats: []
            }
        ];

        floors.forEach(floor => {
            for (let r = 0; r < floor.rows; r++) {
                for (let c = 0; c < floor.cols; c++) {
                    floor.seats.push({
                        id: `${floor.level}-${r}-${c}`,
                        row: r,
                        col: c,
                        status: 'available', // available, occupied, temp-leave
                        userId: null,
                        startTime: null
                    });
                }
            }
        });

        localStorage.setItem('library_seats', JSON.stringify(floors));
    },

    // 初始化用户数据 (模拟一些已有数据)
    initUsers: function() {
        const users = [
            { id: '1001', name: '张三', college: '计算机学院', totalTime: 120 },
            { id: '1002', name: '李四', college: '文学院', totalTime: 85 },
            { id: '1003', name: '王五', college: '计算机学院', totalTime: 200 },
            { id: '1004', name: '赵六', college: '数学学院', totalTime: 150 }
        ];
        localStorage.setItem('library_users', JSON.stringify(users));
    },

    // 获取当前登录用户
    getCurrentUser: function() {
        const userStr = localStorage.getItem('current_user');
        return userStr ? JSON.parse(userStr) : null;
    },

    // 登录
    login: function(studentId, name, college) {
        let users = JSON.parse(localStorage.getItem('library_users'));
        let user = users.find(u => u.id === studentId);
        
        if (!user) {
            user = { id: studentId, name: name, college: college, totalTime: 0 };
            users.push(user);
            localStorage.setItem('library_users', JSON.stringify(users));
        }
        
        localStorage.setItem('current_user', JSON.stringify(user));
        return user;
    },

    // 登出
    logout: function() {
        localStorage.removeItem('current_user');
    },

    // 获取所有楼层数据
    getFloors: function() {
        return JSON.parse(localStorage.getItem('library_seats'));
    },

    // 获取指定楼层数据
    getFloor: function(level) {
        const floors = this.getFloors();
        return floors.find(f => f.level == level);
    },

    // 预约座位
    bookSeat: function(seatId) {
        const user = this.getCurrentUser();
        if (!user) return { success: false, message: '请先登录' };

        // 检查用户是否已有座位
        const floors = this.getFloors();
        let hasSeat = false;
        floors.forEach(f => {
            if (f.seats.some(s => s.userId === user.id)) hasSeat = true;
        });
        if (hasSeat) return { success: false, message: '您当前已有座位，请先离开' };

        // 更新座位状态
        let seatFound = false;
        for (let f of floors) {
            let seat = f.seats.find(s => s.id === seatId);
            if (seat) {
                if (seat.status !== 'available') return { success: false, message: '座位已被占用' };
                seat.status = 'occupied';
                seat.userId = user.id;
                seat.startTime = new Date().getTime();
                seatFound = true;
                break;
            }
        }

        if (seatFound) {
            localStorage.setItem('library_seats', JSON.stringify(floors));
            return { success: true };
        } else {
            return { success: false, message: '座位不存在' };
        }
    },

    // 获取用户当前座位
    getUserSeat: function() {
        const user = this.getCurrentUser();
        if (!user) return null;
        
        const floors = this.getFloors();
        for (let f of floors) {
            const seat = f.seats.find(s => s.userId === user.id);
            if (seat) return { ...seat, floorName: f.name, floorLevel: f.level };
        }
        return null;
    },

    // 暂时离开
    tempLeave: function() {
        const seatInfo = this.getUserSeat();
        if (!seatInfo) return { success: false, message: '当前没有正在使用的座位' };

        const floors = this.getFloors();
        const floor = floors.find(f => f.level === seatInfo.floorLevel);
        const seat = floor.seats.find(s => s.id === seatInfo.id);
        
        if (seat.status === 'occupied') {
            seat.status = 'temp-leave';
            localStorage.setItem('library_seats', JSON.stringify(floors));
            return { success: true };
        } else if (seat.status === 'temp-leave') {
            // 回来
            seat.status = 'occupied';
            localStorage.setItem('library_seats', JSON.stringify(floors));
            return { success: true, message: '欢迎回来' };
        }
        
        return { success: false };
    },

    // 离开座位 (结账)
    leaveSeat: function() {
        const seatInfo = this.getUserSeat();
        if (!seatInfo) return { success: false, message: '当前没有正在使用的座位' };

        const floors = this.getFloors();
        const floor = floors.find(f => f.level === seatInfo.floorLevel);
        const seat = floor.seats.find(s => s.id === seatInfo.id);
        
        // 计算时间
        const endTime = new Date().getTime();
        const durationMinutes = Math.floor((endTime - seat.startTime) / 1000 / 60);

        // 更新用户总时长
        let users = JSON.parse(localStorage.getItem('library_users'));
        let user = users.find(u => u.id === seatInfo.userId);
        if (user) {
            user.totalTime += durationMinutes;
            localStorage.setItem('library_users', JSON.stringify(users));
            // 更新当前缓存的用户信息
            localStorage.setItem('current_user', JSON.stringify(user));
        }

        // 添加记录
        let records = JSON.parse(localStorage.getItem('library_records'));
        records.push({
            userId: seatInfo.userId,
            userName: user ? user.name : '未知',
            college: user ? user.college : '未知',
            seatId: seatInfo.id,
            seatName: `${seatInfo.floorName} ${seatInfo.row+1}排${seatInfo.col+1}座`,
            startTime: seat.startTime,
            endTime: endTime,
            duration: durationMinutes
        });
        localStorage.setItem('library_records', JSON.stringify(records));

        // 释放座位
        seat.status = 'available';
        seat.userId = null;
        seat.startTime = null;
        localStorage.setItem('library_seats', JSON.stringify(floors));

        return { success: true, duration: durationMinutes };
    },

    // 获取排名
    getRankings: function() {
        const users = JSON.parse(localStorage.getItem('library_users'));
        
        // 总排名
        const totalRank = [...users].sort((a, b) => b.totalTime - a.totalTime);

        // 学院排名 (计算每个学院的总时长)
        const collegeMap = {};
        users.forEach(u => {
            if (!collegeMap[u.college]) collegeMap[u.college] = 0;
            collegeMap[u.college] += u.totalTime;
        });

        const collegeRank = Object.keys(collegeMap).map(college => ({
            name: college,
            totalTime: collegeMap[college]
        })).sort((a, b) => b.totalTime - a.totalTime);

        return { totalRank, collegeRank };
    },
    
    // 获取历史记录
    getHistory: function() {
         return JSON.parse(localStorage.getItem('library_records')).reverse(); // 最新的在前面
    },
    
    // 背景切换
    setTheme: function(theme) {
        localStorage.setItem('site_theme', theme);
        document.body.className = theme;
    },
    
    initTheme: function() {
        const theme = localStorage.getItem('site_theme') || 'theme-default';
        document.body.className = theme;
    }
};

// 页面加载时初始化
DataManager.init();
DataManager.initTheme();

export const roles = {
  user: 1,
  patient: 2,
  staff: 3,
  doctor: 4,
  admin: 5,
} as const;

export type Role = (typeof roles)[keyof typeof roles];

export const workspaces = {
  reception: {
    title: 'Tiếp đón',
    description: 'Theo dõi lượt đến và bàn giao lượt khám.',
    sections: {
      intake: {
        title: 'Tiếp đón',
        description: 'Tiếp nhận người bệnh và theo dõi lượt đến.',
      },
      rooms: {
        title: 'Điều phối phòng',
        description: 'Theo dõi hàng đợi tại các phòng được phân công.',
      },
    },
  },
  doctor: {
    title: 'Bác sĩ',
    description: 'Theo dõi lượt khám được phân công và tiến trình chăm sóc.',
    sections: {
      assignments: {
        title: 'Lượt khám được phân công',
        description: 'Danh sách công việc của bác sĩ.',
      },
    },
  },
  ancillary: {
    title: 'Cận lâm sàng',
    description: 'Theo dõi chỉ định thuộc các dịch vụ được phân quyền.',
    sections: {
      services: {
        title: 'Dịch vụ được phân quyền',
        description: 'Danh sách công việc theo dịch vụ.',
      },
    },
  },
  cashier: {
    title: 'Thu ngân',
    description:
      'Tra cứu lượt khám bằng mã người bệnh để thu tiền khám, xử lý tạm ứng cận lâm sàng và quyết toán.',
    sections: {
      payments: {
        title: 'Thanh toán và tạm ứng',
        description: 'Chọn nghiệp vụ cần xử lý cho từng lượt khám.',
      },
    },
  },
  pharmacy: {
    title: 'Nhà thuốc',
    description: 'Tiếp nhận đơn thuốc đã ký từ lượt khám đã quyết toán.',
    sections: {
      prescriptions: {
        title: 'Đơn thuốc',
        description: 'Tra cứu đơn thuốc đủ điều kiện cấp phát.',
      },
    },
  },
  patient: {
    title: 'Cổng người bệnh',
    description: 'Xem hồ sơ và lịch sử khám thuộc tài khoản người bệnh.',
    sections: {
      profile: {
        title: 'Hồ sơ người bệnh',
        description: 'Thông tin cơ bản trong hồ sơ của bạn.',
      },
      history: {
        title: 'Lịch sử khám',
        description: 'Theo dõi các lượt khám của chính mình.',
      },
    },
  },
  admin: {
    title: 'Quản trị',
    description: 'Quản lý tài khoản, quyền truy cập và cấu hình hệ thống.',
    sections: {
      accounts: {
        title: 'Tài khoản và phân quyền',
        description: 'Xem xét tài khoản và quyền truy cập.',
      },
    },
  },
} as const;

export type WorkspaceId = keyof typeof workspaces;
type WorkspaceGrants = {
  patientProfile?: boolean;
  doctorProfile?: boolean;
  roomCoordination?: boolean;
  cashier?: boolean;
  pharmacy?: boolean;
  ancillary?: boolean;
};

const specializedPriority = ['cashier', 'pharmacy', 'ancillary'] as const;

type WorkspaceAccess = {
  [Id in WorkspaceId]: {
    id: Id;
    sections: (keyof (typeof workspaces)[Id]['sections'])[];
  };
}[WorkspaceId];

export function resolveWorkspaces(
  role: Role,
  grants: WorkspaceGrants = {},
): WorkspaceAccess[] {
  if (role === roles.admin) {
    return [{ id: 'admin', sections: ['accounts'] }];
  }

  if (role === roles.doctor && grants.doctorProfile) {
    return [{ id: 'doctor', sections: ['assignments'] }];
  }

  if (role === roles.patient && grants.patientProfile) {
    return [{ id: 'patient', sections: ['profile', 'history'] }];
  }

  if (role !== roles.staff) {
    return [];
  }

  const access: WorkspaceAccess[] = [
    {
      id: 'reception',
      sections: grants.roomCoordination ? ['intake', 'rooms'] : ['intake'],
    },
  ];

  if (grants.cashier) {
    access.push({ id: 'cashier', sections: ['payments'] });
  }

  if (grants.pharmacy) {
    access.push({ id: 'pharmacy', sections: ['prescriptions'] });
  }

  if (grants.ancillary) {
    access.push({ id: 'ancillary', sections: ['services'] });
  }

  return access;
}

export function workspacePath(id: WorkspaceId) {
  return '/workspaces/' + id;
}

export function defaultDestination(access: WorkspaceAccess[]) {
  const preferred = specializedPriority.find((id) => findWorkspace(access, id));
  const destination = preferred ?? access[0]?.id;

  return destination ? workspacePath(destination) : '/account';
}

export function findWorkspace(access: WorkspaceAccess[], id: string) {
  return access.find((workspace) => workspace.id === id);
}
